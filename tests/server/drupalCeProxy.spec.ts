import { afterEach, describe, expect, it, vi } from 'vitest'
import { createError, proxyRequest } from 'h3'
import {
  assertStirDrupalPageResponse,
  createStirDrupalProxyFetch,
  getStirDrupalCeProxyTargets,
  handleStirDrupalProxyResponse,
  isStirDrupalMenuProxyPathAllowed,
  isStirDrupalProxyPathSafe,
  proxyStirDrupalCeRequest,
  proxyStirDrupalMenuRequest,
} from '../../layers/core/server/utils/drupalCeProxy'
import {
  markStirPrivateResponse,
  replaceStirDrupalSetCookies,
} from '../../layers/foundation/server/utils/stirDrupalApi'

vi.mock('h3', async (importOriginal) => ({
  ...(await importOriginal<typeof import('h3')>()),
  proxyRequest: vi.fn(),
}))

const SESSION_NAME = `SSESS${'a'.repeat(32)}`

const createEvent = (
  cookie = '',
  url = '/',
  options: { method?: string, origin?: string } = {},
) => {
  const responseHeaders = new Map<string, string | string[]>()
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = {}

  if (cookie) headers.cookie = cookie
  if (options.origin) headers.origin = options.origin

  return {
    event: {
      context: {},
      method,
      path: url,
      node: {
        req: {
          headers,
          method,
          url,
        },
        res: {
          getHeader: (name: string) => responseHeaders.get(name.toLowerCase()),
          removeHeader: (name: string) => responseHeaders.delete(name.toLowerCase()),
          setHeader: (name: string, value: string | string[]) => {
            responseHeaders.set(name.toLowerCase(), value)
          },
        },
      },
    } as never,
    responseHeaders,
  }
}

const stubRuntimeConfig = (
  overrides: Record<string, unknown> = {},
): void => {
  vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
    apiKey: 'server-api-key',
    public: {
      drupalCe: {
        ceApiEndpoint: '/ce-api',
        drupalBaseUrl: 'https://cms.example.test',
        menuBaseUrl: 'https://menus.example.test',
      },
    },
    ...overrides,
  }))
}

describe('Drupal CE proxy boundary', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it.each(['POST', 'PATCH', 'PUT', 'DELETE'])('refuses a %s through the CE proxy', async (method) => {
    stubRuntimeConfig({ siteUrl: 'https://site.example.test' })
    vi.mocked(proxyRequest).mockClear()

    const { event } = createEvent('', '/', {
      method,
      origin: 'https://site.example.test',
    })

    await expect(
      proxyStirDrupalCeRequest(
        event,
        'ce-api/stir-layout-builder/paragraph/42/text',
      ),
    ).rejects.toMatchObject({ statusCode: 405 })

    expect(proxyRequest).not.toHaveBeenCalled()
  })

  it('does not require an origin for CE proxy reads', async () => {
    stubRuntimeConfig({ siteUrl: 'https://site.example.test' })
    vi.mocked(proxyRequest).mockClear()

    const { event } = createEvent()

    await proxyStirDrupalCeRequest(event, 'ce-api/node/1')

    expect(proxyRequest).toHaveBeenCalledTimes(1)
  })

  it('turns a CMS redirect or a feed into a 404 and an HTML 200 into a 502, not a crash', async () => {
    stubRuntimeConfig()
    vi.mocked(proxyRequest).mockClear()

    const { event, responseHeaders } = createEvent()

    await proxyStirDrupalCeRequest(event, 'ce-api/webroot/index.php/_environment')

    const { onResponse } = vi.mocked(proxyRequest).mock.calls[0]![2] as unknown as {
      onResponse: (event: never, response: Response) => void
    }
    const html = '<html><head><title>307 Temporary Redirect</title></head></html>'

    responseHeaders.set('location', '/webroot/_environment')
    expect(() => onResponse(event, new Response(html, {
      status: 307,
      headers: { 'content-type': 'text/html', location: '/webroot/_environment' },
    }))).toThrowError(expect.objectContaining({ statusCode: 404 }))
    expect(responseHeaders.has('location')).toBe(false)

    // The CMS's cache header is already copied over; the 502 must not be cached.
    responseHeaders.set('cache-control', 'public, max-age=3600')
    expect(() => onResponse(event, new Response(html, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=UTF-8' },
    }))).toThrowError(expect.objectContaining({ statusCode: 502 }))
    expect(responseHeaders.get('cache-control')).toBe('no-store')

    expect(() => onResponse(event, new Response('<rss version="2.0"></rss>', {
      status: 200,
      headers: { 'content-type': 'application/rss+xml; charset=utf-8' },
    }))).toThrowError(expect.objectContaining({ statusCode: 404 }))

    expect(() => onResponse(event, new Response('{"title":"Home"}', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }))).not.toThrow()
  })

  it('lets JSON pages, errors and revalidations through the page guard', () => {
    const { event } = createEvent()
    const answer = (status: number, type?: string) =>
      new Response([204, 304].includes(status) ? null : '{}', { status, headers: type ? { 'content-type': type } : {} })

    for (const response of [
      answer(200, 'application/json'),
      answer(200, 'application/json; charset=utf-8'),
      answer(304),
      answer(404, 'application/json'),
      answer(403, 'text/html'),
      answer(503, 'text/html'),
    ]) {
      expect(() => assertStirDrupalPageResponse(event, response)).not.toThrow()
    }

    for (const response of [answer(301, 'text/html'), answer(302), answer(307, 'text/html')]) {
      expect(() => assertStirDrupalPageResponse(event, response)).toThrowError(expect.objectContaining({ statusCode: 404 }))
    }

    // Another format (a feed, plain text) is something Nuxt cannot render.
    for (const response of [answer(200, 'application/rss+xml'), answer(200, 'text/plain')]) {
      expect(() => assertStirDrupalPageResponse(event, response)).toThrowError(expect.objectContaining({ statusCode: 404 }))
    }

    for (const response of [answer(200, 'text/html'), answer(204)]) {
      expect(() => assertStirDrupalPageResponse(event, response)).toThrowError(expect.objectContaining({ statusCode: 502 }))
    }
  })

  it('leaves mutations to their own handling', () => {
    const { event } = createEvent('', '/', { method: 'POST' })

    expect(() => assertStirDrupalPageResponse(event, new Response('<html>', { status: 307 }))).not.toThrow()
  })

  it('refuses a CMS redirect or an HTML answer to a menu read', async () => {
    stubRuntimeConfig()
    vi.mocked(proxyRequest).mockClear()

    const { event, responseHeaders } = createEvent()

    await proxyStirDrupalMenuRequest(event, 'api/menu_items/main')

    const { onResponse } = vi.mocked(proxyRequest).mock.calls[0]![2] as unknown as {
      onResponse: (event: never, response: Response) => void
    }

    responseHeaders.set('location', 'https://cms.example.test/user/login')
    expect(() => onResponse(event as never, new Response('', {
      status: 302,
      headers: { location: 'https://cms.example.test/user/login' },
    }))).toThrowError(expect.objectContaining({ statusCode: 404 }))
    expect(responseHeaders.has('location')).toBe(false)

    expect(() => onResponse(event as never, new Response('<html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    }))).toThrowError(expect.objectContaining({ statusCode: 502 }))

    expect(() => onResponse(event as never, new Response('[]', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }))).not.toThrow()
  })

  it('reports a CMS that misses the request timeout as a 504, other failures as 502', async () => {
    stubRuntimeConfig()
    const badGateway = (cause: unknown) =>
      createError({ statusCode: 502, statusMessage: 'Bad Gateway', cause })
    const timedOut = () => badGateway(new DOMException('The operation was aborted due to timeout', 'TimeoutError'))

    vi.mocked(proxyRequest).mockRejectedValueOnce(timedOut())
    await expect(proxyStirDrupalCeRequest(createEvent().event, 'ce-api/resource/form-3461'))
      .rejects.toMatchObject({ statusCode: 504, statusMessage: 'Gateway Timeout', message: 'CMS did not answer within 10 s' })

    vi.mocked(proxyRequest).mockRejectedValueOnce(timedOut())
    await expect(proxyStirDrupalMenuRequest(createEvent().event, 'api/menu_items/main'))
      .rejects.toMatchObject({ statusCode: 504, message: 'CMS did not answer within 10 s' })

    // A refused or dropped connection is still a bad gateway.
    vi.mocked(proxyRequest).mockRejectedValueOnce(badGateway(new TypeError('fetch failed')))
    await expect(proxyStirDrupalCeRequest(createEvent().event, 'ce-api/node/1'))
      .rejects.toMatchObject({ statusCode: 502, statusMessage: 'Bad Gateway' })
  })

  it('resolves the configured CE and menu targets', () => {
    stubRuntimeConfig()

    expect(getStirDrupalCeProxyTargets()).toEqual({
      ceBaseUrl: 'https://cms.example.test/ce-api',
      menuBaseUrl: 'https://menus.example.test',
    })
  })

  it('fetches menus through the CE API unless a menu origin is configured', () => {
    // Under /ce-api Lupus Decoupled answers as an API: menu links stay
    // relative paths instead of absolute frontend URLs.
    stubRuntimeConfig({
      public: {
        drupalCe: { ceApiEndpoint: '/ce-api', drupalBaseUrl: 'https://cms.example.test' },
      },
    })

    expect(getStirDrupalCeProxyTargets()).toEqual({
      ceBaseUrl: 'https://cms.example.test/ce-api',
      menuBaseUrl: 'https://cms.example.test/ce-api',
    })
  })

  it('preserves deployment-time Drupal CE origin overrides', () => {
    stubRuntimeConfig({
      public: {
        drupalCe: {
          ceApiEndpoint: '/custom-ce',
          drupalBaseUrl: 'https://runtime.example.test',
          menuBaseUrl: 'https://runtime-menu.example.test',
        },
      },
    })

    expect(getStirDrupalCeProxyTargets()).toEqual({
      ceBaseUrl: 'https://runtime.example.test/custom-ce',
      menuBaseUrl: 'https://runtime-menu.example.test',
    })
  })

  it('forwards only the Drupal session cookie, server API key and read headers', async () => {
    stubRuntimeConfig()
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'))

    vi.stubGlobal('fetch', fetchMock)

    const { event } = createEvent(
      `analytics=secret; ${SESSION_NAME}=session-value`,
    )
    const proxyFetch = createStirDrupalProxyFetch(event)

    await proxyFetch('https://cms.example.test/ce-api/about', {
      headers: {
        cookie: 'protected_access=secret',
        forwarded: 'for=203.0.113.10;proto=http',
        'x-api-key': 'client-supplied-key',
        'x-forwarded-for': '203.0.113.10',
        'x-forwarded-host': 'attacker.example.test',
        'x-forwarded-port': '80',
        'x-forwarded-proto': 'http',
        'x-real-ip': '203.0.113.10',
        'x-request-id': 'request-id',
        'x-csrf-token': 'client-token',
        authorization: 'Bearer client-token',
        accept: 'application/json',
        'accept-language': 'fr',
        'if-none-match': '"etag"',
        'user-agent': 'Test browser',
      },
    })

    const requestHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers)

    expect(requestHeaders.get('cookie')).toBe(
      `${SESSION_NAME}=session-value`,
    )
    expect(requestHeaders.get('x-api-key')).toBe('server-api-key')
    expect(requestHeaders.has('forwarded')).toBe(false)
    expect(requestHeaders.has('x-forwarded-for')).toBe(false)
    expect(requestHeaders.has('x-forwarded-host')).toBe(false)
    expect(requestHeaders.has('x-forwarded-port')).toBe(false)
    expect(requestHeaders.has('x-forwarded-proto')).toBe(false)
    expect(requestHeaders.has('x-real-ip')).toBe(false)
    expect(requestHeaders.has('x-request-id')).toBe(false)
    expect(requestHeaders.has('x-csrf-token')).toBe(false)
    expect(requestHeaders.has('authorization')).toBe(false)
    expect(requestHeaders.get('accept')).toBe('application/json')
    expect(requestHeaders.get('accept-language')).toBe('fr')
    expect(requestHeaders.get('if-none-match')).toBe('"etag"')
    expect(requestHeaders.get('user-agent')).toBe('Test browser')
    expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe('manual')
  })

  it.each(['no-cache', 'public, max-age=0', 'public, max-age=30, s-maxage=10', 'public, max-age=900'])('preserves producer cache policy %s', (policy) => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    responseHeaders.set('cache-control', policy)
    handleStirDrupalProxyResponse(event, new Response('{}', { headers: { 'cache-control': policy } }))
    expect(responseHeaders.get('cache-control')).toBe(policy)
  })

  it('aborts a stalled CE fetch at the shared deadline', async () => {
    stubRuntimeConfig({ drupalRequestTimeoutMs: 10 })
    vi.stubGlobal('fetch', vi.fn((_input, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true })
    })))
    await expect(createStirDrupalProxyFetch(createEvent().event)('https://cms.example.test/ce-api'))
      .rejects.toMatchObject({ name: 'TimeoutError' })
  })

  // Real AbortSignal timers, a thousand times faster.
  const scaleTimeouts = () => {
    const timeout = AbortSignal.timeout.bind(AbortSignal)

    vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => timeout(Math.ceil(ms / 1000)))
  }
  const stall = () => vi.fn((_input, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true })
  }))

  it('sends a GET that stalls past the first attempt once more', async () => {
    stubRuntimeConfig({ drupalRequestTimeoutMs: 10_000 })
    scaleTimeouts()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetchMock = vi.fn(stall()).mockImplementationOnce(stall()).mockResolvedValueOnce(new Response('{}'))

    vi.stubGlobal('fetch', fetchMock)

    const response = await createStirDrupalProxyFetch(createEvent().event)('https://cms.example.test/ce-api/about?x=1')

    expect(response.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(AbortSignal.timeout).toHaveBeenNthCalledWith(1, 3_000)
    expect(console.warn).toHaveBeenCalledWith('[stir] retrying GET https://cms.example.test/ce-api/about after 3000 ms without an answer')
  })

  it('does not resend a stalled POST or an answered GET', async () => {
    stubRuntimeConfig({ drupalRequestTimeoutMs: 10_000 })
    scaleTimeouts()
    const answered = vi.fn().mockResolvedValue(new Response('The site is being updated.', { status: 503 }))

    vi.stubGlobal('fetch', answered)
    expect((await createStirDrupalProxyFetch(createEvent().event)('https://cms.example.test/ce-api')).status).toBe(503)
    expect(answered).toHaveBeenCalledTimes(1)

    const stalled = stall()

    vi.stubGlobal('fetch', stalled)
    await expect(createStirDrupalProxyFetch(createEvent().event)('https://cms.example.test/ce-api', { method: 'POST', body: '{}' }))
      .rejects.toMatchObject({ name: 'TimeoutError' })
    expect(stalled).toHaveBeenCalledTimes(1)
    expect(AbortSignal.timeout).toHaveBeenLastCalledWith(10_000)
  })

  it('preserves caller cancellation', async () => {
    stubRuntimeConfig()
    const controller = new AbortController()

    vi.stubGlobal('fetch', vi.fn((_input, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true })
    })))
    const pending = createStirDrupalProxyFetch(createEvent().event)('https://cms.example.test/ce-api', { signal: controller.signal })

    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('confines proxy and menu paths to their intended endpoints', () => {
    expect(isStirDrupalProxyPathSafe('page/about')).toBe(true)
    expect(isStirDrupalProxyPathSafe('../admin')).toBe(false)
    expect(isStirDrupalProxyPathSafe('%2e%2e/admin')).toBe(false)
    expect(isStirDrupalProxyPathSafe('%252e%252e/admin')).toBe(false)
    expect(isStirDrupalProxyPathSafe('page%2Fadmin')).toBe(false)
    expect(isStirDrupalProxyPathSafe('page\\admin')).toBe(false)

    expect(isStirDrupalMenuProxyPathAllowed(
      'api/menu_items/main',
      'api/menu_items/$$$NAME$$$',
    )).toBe(true)
    expect(isStirDrupalMenuProxyPathAllowed(
      'fr/api/menu_items/main',
      'api/menu_items/$$$NAME$$$',
    )).toBe(true)
    expect(isStirDrupalMenuProxyPathAllowed(
      'admin/config',
      'api/menu_items/$$$NAME$$$',
    )).toBe(false)
    expect(isStirDrupalMenuProxyPathAllowed(
      '%2e%2e/admin',
      'api/menu_items/$$$NAME$$$',
    )).toBe(false)
  })

  it('allows only read methods on the menu proxy', async () => {
    await expect(proxyStirDrupalMenuRequest({
      method: 'POST',
    } as never, 'api/menu_items/main')).rejects.toMatchObject({
      statusCode: 405,
    })
  })

  it('preserves query options when proxying menu requests', async () => {
    stubRuntimeConfig()
    const { event } = createEvent(
      '',
      '/api/menu/api/menu_items/main?_format=json&depth=3',
    )

    await proxyStirDrupalMenuRequest(event, 'api/menu_items/main')

    expect(proxyRequest).toHaveBeenCalledWith(
      event,
      'https://menus.example.test/api/menu_items/main?_format=json&depth=3',
      expect.any(Object),
    )
  })

  it('does not forward empty or client-supplied credentials', async () => {
    stubRuntimeConfig({ apiKey: '' })
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'))

    vi.stubGlobal('fetch', fetchMock)

    const { event } = createEvent('analytics=secret')
    const proxyFetch = createStirDrupalProxyFetch(event)

    await proxyFetch('https://cms.example.test/ce-api/about', {
      headers: {
        cookie: 'protected_access=secret',
        'x-api-key': 'client-supplied-key',
      },
    })

    const requestHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers)

    expect(requestHeaders.has('cookie')).toBe(false)
    expect(requestHeaders.has('x-api-key')).toBe(false)
  })

  it('replaces upstream cookies with standard and configured Drupal sessions', () => {
    stubRuntimeConfig({
      drupalSessionCookieNames: ['custom_drupal_session'],
    })
    const { event, responseHeaders } = createEvent()

    responseHeaders.set('set-cookie', 'tracking=existing')
    replaceStirDrupalSetCookies(event, {
      headers: {
        getSetCookie: () => [
          `${SESSION_NAME}=deleted; Max-Age=0; Path=/; HttpOnly`,
          'custom_drupal_session=value; Path=/; Secure',
          'tracking=value; Path=/',
        ],
      },
    })

    expect(responseHeaders.get('set-cookie')).toEqual([
      `${SESSION_NAME}=deleted; Max-Age=0; Path=/; HttpOnly`,
      'custom_drupal_session=value; Path=/; Secure',
    ])
  })

  it('splits a combined Set-Cookie fallback without losing Expires values', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    replaceStirDrupalSetCookies(event, {
      headers: {
        get: () => [
          `${SESSION_NAME}=value; Expires=Wed, 21 Oct 2030 07:28:00 GMT; Path=/`,
          'tracking=value; Path=/',
        ].join(', '),
      },
    })

    expect(responseHeaders.get('set-cookie')).toBe(
      `${SESSION_NAME}=value; Expires=Wed, 21 Oct 2030 07:28:00 GMT; Path=/`,
    )
  })

  it('prevents shared caching when a Drupal session reaches the proxy', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent(
      `${SESSION_NAME}=session-value`,
    )

    responseHeaders.set('cache-control', 'public, max-age=300')
    handleStirDrupalProxyResponse(event, new Response('{}'))

    expect(responseHeaders.get('cache-control')).toBe(
      'private, no-store, max-age=0',
    )
  })

  it('never replaces an existing private page boundary with public proxy caching', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    responseHeaders.set('cache-control', 'private, no-store, max-age=0')
    handleStirDrupalProxyResponse(event, new Response('{}'))

    expect(responseHeaders.get('cache-control')).toBe(
      'private, no-store, max-age=0',
    )
  })

  it('requires browsers to revalidate anonymous CE responses', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    responseHeaders.set('cache-control', 'public, max-age=3600')
    handleStirDrupalProxyResponse(event, new Response('{}'))

    expect(responseHeaders.get('cache-control')).toBe(
      'public, max-age=0, must-revalidate, s-maxage=300',
    )
  })

  it('does not make anonymous write responses publicly cacheable', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    Object.assign(event, { method: 'POST' })

    responseHeaders.set('cache-control', 'no-store')
    handleStirDrupalProxyResponse(event, new Response('{}'))

    expect(responseHeaders.get('cache-control')).toBe('no-store')
  })

  it('preserves an upstream private cache boundary for anonymous requests', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    responseHeaders.set('cache-control', 'private, max-age=60')
    handleStirDrupalProxyResponse(event, new Response('{}', {
      headers: { 'cache-control': 'private, max-age=60' },
    }))

    expect(responseHeaders.get('cache-control')).toBe(
      'private, no-store, max-age=0',
    )
  })

  // proxyRequest copies Drupal's headers over an earlier private marker, such
  // as the protected-content boundary's, before this handler runs.
  it('keeps a response private that was marked private before Drupal answered', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    markStirPrivateResponse(event)
    responseHeaders.set('cache-control', 'max-age=3600, public')
    handleStirDrupalProxyResponse(event, new Response('{}', {
      headers: { 'cache-control': 'max-age=3600, public' },
    }))

    expect(responseHeaders.get('cache-control')).toBe(
      'private, no-store, max-age=0',
    )
  })

  it('does not make Drupal error responses publicly cacheable', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    responseHeaders.set('cache-control', 'no-cache')
    handleStirDrupalProxyResponse(event, new Response('{}', { status: 404 }))

    expect(responseHeaders.get('cache-control')).toBe('no-cache')
  })

  it('prevents shared caching when Drupal creates a session', () => {
    stubRuntimeConfig()
    const { event, responseHeaders } = createEvent()

    responseHeaders.set('cache-control', 'public, max-age=300')
    handleStirDrupalProxyResponse(event, new Response('{}', {
      headers: {
        'set-cookie': `${SESSION_NAME}=session-value; Path=/; HttpOnly`,
      },
    }))

    expect(responseHeaders.get('cache-control')).toBe(
      'private, no-store, max-age=0',
    )
    expect(responseHeaders.get('set-cookie')).toBe(
      `${SESSION_NAME}=session-value; Path=/; HttpOnly`,
    )
  })
})
