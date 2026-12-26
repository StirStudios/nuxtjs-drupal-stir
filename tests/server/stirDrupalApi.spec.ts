import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  appendStirDrupalSetCookies,
  filterStirDrupalSessionCookies,
  getStirDrupalApiConfig,
  markStirPublicResponse,
  splitStirSetCookieHeader,
  stirDrupalApiRequest,
  throwStirDrupalApiError,
  createStirDrupalUpstreamError,
} from '../../layers/foundation/server/utils/stirDrupalApi'

const SESSION_NAME = `SSESS${'a'.repeat(32)}`

const createEvent = (cookie = '') => {
  const headers = new Map<string, string | string[]>()

  return {
    event: {
      context: {},
      node: {
        req: {
          headers: {
            'sec-fetch-site': 'same-origin',
            ...(cookie ? { cookie } : {}),
          },
        },
        res: {
          getHeader: (name: string) => headers.get(name.toLowerCase()),
          removeHeader: (name: string) => headers.delete(name.toLowerCase()),
          setHeader: (name: string, value: string | string[]) => {
            headers.set(name.toLowerCase(), value)
          },
        },
      },
    } as never,
    headers,
  }
}

describe('markStirPublicResponse', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('caches an anonymous response and varies on what the decision reads', () => {
    const { event, headers } = createEvent()

    markStirPublicResponse(event)

    expect(headers.get('cache-control')).toBe('public')
    expect(headers.get('vary')).toBe('Cookie, Authorization')
  })

  // A shared cache storing a signed-in response would serve it to everyone.
  it('falls back to private for a session cookie or Authorization header', () => {
    const withSession = createEvent(`${SESSION_NAME}=value`)

    markStirPublicResponse(withSession.event, )
    expect(withSession.headers.get('cache-control')).toBe('private, no-store, max-age=0')

    const withAuth = createEvent()
    const authHeaders = (withAuth.event as unknown as {
      node: { req: { headers: Record<string, string> } }
    }).node.req.headers

    authHeaders.authorization = 'Bearer token'
    markStirPublicResponse(withAuth.event, )
    expect(withAuth.headers.get('cache-control')).toBe('private, no-store, max-age=0')
  })

  it('accepts a narrower vary list', () => {
    const { event, headers } = createEvent()

    markStirPublicResponse(event, { vary: ['Accept-Language'] })

    expect(headers.get('vary')).toBe('Accept-Language')
  })
})

describe('Stir Drupal API boundary', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('prefers the server Drupal URL and normalizes the timeout', () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      drupalRequestTimeoutMs: 2500,
      public: {
        drupalCe: {
          drupalBaseUrl: 'https://browser.example.test',
          serverDrupalBaseUrl: 'http://drupal.internal/',
        },
      },
    }))

    expect(getStirDrupalApiConfig()).toEqual({
      apiKey: 'api-key',
      baseUrl: 'http://drupal.internal',
      requestTimeoutMs: 2500,
    })
  })

  it('forwards only strictly named Drupal session cookies', () => {
    expect(filterStirDrupalSessionCookies([
      'analytics=private',
      `${SESSION_NAME}=session-value`,
      'SSESS=too-short',
      `not_${SESSION_NAME}=wrong-prefix`,
    ].join('; '))).toBe(`${SESSION_NAME}=session-value`)
  })

  it('supports explicitly configured custom Drupal session cookie names', () => {
    expect(filterStirDrupalSessionCookies(
      'analytics=private; custom_drupal_session=session-value',
      ['custom_drupal_session'],
    )).toBe('custom_drupal_session=session-value')
  })

  it('splits combined Set-Cookie headers without splitting Expires dates', () => {
    expect(splitStirSetCookieHeader(
      'session=first; Expires=Wed, 21 Oct 2037 07:28:00 GMT; Path=/; HttpOnly, preference=compact; Path=/',
    )).toEqual([
      'session=first; Expires=Wed, 21 Oct 2037 07:28:00 GMT; Path=/; HttpOnly',
      'preference=compact; Path=/',
    ])
  })

  it('uses the filtered session cookie, timeout, and private cache policy', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      drupalRequestTimeoutMs: 3500,
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    const raw = vi.fn().mockResolvedValue({
      _data: { authenticated: true },
      headers: { getSetCookie: () => [] },
    })

    vi.stubGlobal('$fetch', { raw })

    const { event, headers } = createEvent(
      `analytics=secret; ${SESSION_NAME}=session-value`,
    )

    await expect(stirDrupalApiRequest(event, '/api/auth/session', {
      method: 'GET',
      forwardCookies: true,
    })).resolves.toEqual({ authenticated: true })

    expect(raw).toHaveBeenCalledWith(
      'https://cms.example.test/api/auth/session',
      expect.objectContaining({
        headers: {
          cookie: `${SESSION_NAME}=session-value`,
          'x-api-key': 'api-key',
        },
        redirect: 'manual',
        retry: false,
        timeout: 3000,
      }),
    )
    expect(headers.get('cache-control')).toBe('private, no-store, max-age=0')
  })

  it('adds a Drupal CSRF token to cookie-authenticated mutations', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    const raw = vi.fn()
      .mockResolvedValueOnce({
        _data: 'rest-csrf-token',
        headers: { getSetCookie: () => [] },
        status: 200,
      })
      .mockResolvedValueOnce({
        _data: { updated: true },
        headers: { getSetCookie: () => [] },
        status: 200,
      })

    vi.stubGlobal('$fetch', { raw })
    const { event } = createEvent(`${SESSION_NAME}=session-value`)

    await stirDrupalApiRequest(event, '/api/account/settings/values', {
      method: 'PATCH',
      forwardCookies: true,
      body: { values: { name: 'Updated' } },
    })

    expect(raw).toHaveBeenNthCalledWith(
      1,
      'https://cms.example.test/session/token',
      expect.objectContaining({
        headers: {
          cookie: `${SESSION_NAME}=session-value`,
          'x-api-key': 'api-key',
        },
        redirect: 'manual',
      }),
    )
    expect(raw).toHaveBeenNthCalledWith(
      2,
      'https://cms.example.test/api/account/settings/values',
      expect.objectContaining({
        headers: {
          cookie: `${SESSION_NAME}=session-value`,
          'x-api-key': 'api-key',
          'x-csrf-token': 'rest-csrf-token',
        },
        method: 'PATCH',
        redirect: 'manual',
      }),
    )
  })

  it('blocks cross-origin mutations before contacting Drupal', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      siteUrl: 'https://www.example.test',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    const raw = vi.fn()

    vi.stubGlobal('$fetch', { raw })
    const { event } = createEvent()
    const requestHeaders = (
      event as { node: { req: { headers: Record<string, string> } } }
    ).node.req.headers

    requestHeaders.origin = 'https://malicious.example.test'

    await expect(stirDrupalApiRequest(event, '/api/account/settings/values', {
      method: 'PATCH',
      body: { values: { name: 'Updated' } },
    })).rejects.toMatchObject({
      statusCode: 403,
      statusMessage: 'Cross-origin request blocked',
    })
    expect(raw).not.toHaveBeenCalled()
  })

  it('marks anonymous mutations private and no-store', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    vi.stubGlobal('$fetch', {
      raw: vi.fn().mockResolvedValue({
        _data: { subscribed: true },
        headers: { getSetCookie: () => [] },
        status: 200,
      }),
    })
    const { event, headers } = createEvent()

    await stirDrupalApiRequest(event, '/api/newsletter/subscribe', {
      method: 'POST',
      body: { email: 'person@example.test' },
    })

    expect(headers.get('cache-control')).toBe('private, no-store, max-age=0')
  })

  it('forwards multipart bodies through the protected mutation boundary', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    const raw = vi.fn().mockResolvedValue({
      _data: { uploaded: true },
      headers: { getSetCookie: () => [] },
      status: 200,
    })

    vi.stubGlobal('$fetch', { raw })
    const { event } = createEvent()
    const body = new FormData()

    body.append('slot', 'gallery')
    body.append('files[]', new Blob(['image']), 'image.webp')

    await stirDrupalApiRequest(event, '/api/account/profile/media', {
      method: 'POST',
      body,
      forwardCookies: true,
    })

    expect(raw).toHaveBeenCalledWith(
      'https://cms.example.test/api/account/profile/media',
      expect.objectContaining({ body }),
    )
  })

  it('supports an explicit same-origin opt-out for trusted server integrations', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    const raw = vi.fn().mockResolvedValue({
      _data: { accepted: true },
      headers: { getSetCookie: () => [] },
      status: 200,
    })

    vi.stubGlobal('$fetch', { raw })
    const { event } = createEvent()
    const requestHeaders = (
      event as { node: { req: { headers: Record<string, string> } } }
    ).node.req.headers

    delete requestHeaders['sec-fetch-site']

    await expect(stirDrupalApiRequest(event, '/api/integration/callback', {
      method: 'POST',
      enforceSameOrigin: false,
    })).resolves.toEqual({ accepted: true })
    expect(raw).toHaveBeenCalledOnce()
  })

  it('rejects upstream redirects instead of returning a false success', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    vi.stubGlobal('$fetch', {
      raw: vi.fn().mockResolvedValue({
        _data: undefined,
        headers: { getSetCookie: () => [] },
        status: 302,
      }),
    })

    const { event } = createEvent()

    await expect(stirDrupalApiRequest(event, '/api/auth/login'))
      .rejects.toMatchObject({
        statusCode: 502,
        statusMessage: 'Drupal upstream redirect was rejected',
      })
  })

  it('forwards only Drupal session Set-Cookie headers', () => {
    const { event, headers } = createEvent()

    appendStirDrupalSetCookies(event, {
      headers: {
        getSetCookie: () => [
          `${SESSION_NAME}=session-value; Path=/; HttpOnly`,
          'tracking=value; Path=/',
        ],
      },
    })

    expect(headers.get('set-cookie')).toBe(
      `${SESSION_NAME}=session-value; Path=/; HttpOnly`,
    )
  })

  it('forwards a normalized trusted client IP for Drupal auth limits', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      drupalClientIpForwarding: {
        enabled: true,
        trustProxy: true,
      },
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    const raw = vi.fn().mockResolvedValue({
      _data: { authenticated: true },
      headers: { getSetCookie: () => [] },
    })

    vi.stubGlobal('$fetch', { raw })

    const { event } = createEvent()
    const requestHeaders = (
      event as { node: { req: { headers: Record<string, string> } } }
    ).node.req.headers

    // A visitor can put anything first in X-Forwarded-For; nginx overwrites
    // X-Real-IP with the address it actually saw.
    requestHeaders['x-forwarded-for'] = '198.51.100.99, 203.0.113.10'
    requestHeaders['x-real-ip'] = '203.0.113.10'

    await stirDrupalApiRequest(event, '/api/auth/login', {
      forwardClientIp: true,
    })

    expect(raw).toHaveBeenCalledWith(
      'https://cms.example.test/api/auth/login',
      expect.objectContaining({
        headers: {
          'x-api-key': 'api-key',
          'x-forwarded-for': '203.0.113.10',
          'x-real-ip': '203.0.113.10',
        },
        redirect: 'manual',
      }),
    )
  })

  describe('visitor address forwarding', () => {
    const forwardedHeaders = async (
      forwarding: Record<string, unknown> | undefined,
      request: { headers?: Record<string, string>, socketAddress?: string } = {},
    ) => {
      vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
        apiKey: 'api-key',
        ...(forwarding ? { drupalClientIpForwarding: forwarding } : {}),
        public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
      }))
      const raw = vi.fn().mockResolvedValue({
        _data: {},
        headers: { getSetCookie: () => [] },
      })

      vi.stubGlobal('$fetch', { raw })

      const { event } = createEvent()
      const req = (event as { node: { req: Record<string, unknown> & { headers: Record<string, string> } } }).node.req

      Object.assign(req.headers, request.headers)
      if (request.socketAddress) req.socket = { remoteAddress: request.socketAddress }

      await stirDrupalApiRequest(event, '/api/auth/login', { forwardClientIp: true })

      return raw.mock.calls[0]?.[1].headers as Record<string, string>
    }

    const behindNginx = { headers: { 'x-real-ip': '203.0.113.10' }, socketAddress: '192.0.2.4' }

    it('forwards the address nginx saw when nothing is configured', async () => {
      for (const forwarding of [undefined, {}]) {
        expect(await forwardedHeaders(forwarding, behindNginx)).toMatchObject({
          'x-forwarded-for': '203.0.113.10',
          'x-real-ip': '203.0.113.10',
        })
      }
    })

    it('keeps the behaviour of sites that set both settings to true', async () => {
      expect(await forwardedHeaders({ enabled: true, trustProxy: true }, behindNginx)).toMatchObject({
        'x-real-ip': '203.0.113.10',
      })
    })

    it('forwards nothing when a site turns forwarding off', async () => {
      const headers = await forwardedHeaders({ enabled: false }, behindNginx)

      expect(headers).not.toHaveProperty('x-real-ip')
      expect(headers).not.toHaveProperty('x-forwarded-for')
    })

    it('ignores the proxy headers of a site that stops trusting them', async () => {
      expect(await forwardedHeaders({ trustProxy: false }, behindNginx)).toMatchObject({
        'x-forwarded-for': '192.0.2.4',
        'x-real-ip': '192.0.2.4',
      })
    })

    it('forwards nothing without a usable address', async () => {
      for (const request of [{}, { headers: { 'x-real-ip': 'not-an-address' } }]) {
        const headers = await forwardedHeaders(undefined, request)

        expect(headers).not.toHaveProperty('x-real-ip')
        expect(headers).not.toHaveProperty('x-forwarded-for')
      }
    })
  })

  it('does not expose upstream server errors or messages', () => {
    expect(() => throwStirDrupalApiError({
      statusCode: 500,
      data: { message: 'Database password leaked' },
    }, 'Registration failed')).toThrow(expect.objectContaining({
      statusCode: 502,
      statusMessage: 'Registration failed',
    }))
  })

  it('never shows Drupal\'s own error message to users', () => {
    expect(() => throwStirDrupalApiError({
      status: 403,
      data: { message: 'X-CSRF-Token request header is invalid' },
    }, 'Could not save')).toThrow(expect.objectContaining({
      statusCode: 403,
      statusMessage: 'Could not save',
    }))
  })

  it('passes Drupal Maintenance mode on as a 503 with its message', () => {
    const maintenance = {
      statusCode: 503,
      data: 'Example is currently under maintenance.',
    }
    const expected = expect.objectContaining({
      statusCode: 503,
      data: { maintenanceMessage: 'Example is currently under maintenance.' },
    })

    expect(() => throwStirDrupalApiError(maintenance, 'Sign in failed')).toThrow(expected)
    expect(createStirDrupalUpstreamError(maintenance, 'Failed to load')).toEqual(expected)
  })

  it('never passes an HTML page on as the maintenance message', () => {
    const error = createStirDrupalUpstreamError({
      status: 503,
      data: '<!DOCTYPE html><html><body>Backend fetch failed</body></html>',
    }, 'Failed to load')

    expect(error.statusCode).toBe(503)
    expect(error.data).toBeUndefined()
  })

  it('keeps client errors and turns other upstream failures into a 502', () => {
    expect(createStirDrupalUpstreamError({ status: 404, data: { message: 'x' } }, 'Failed to load'))
      .toEqual(expect.objectContaining({ statusCode: 404, statusMessage: 'Failed to load' }))
    expect(createStirDrupalUpstreamError({ status: 500 }, 'Failed to load'))
      .toEqual(expect.objectContaining({ statusCode: 502, statusMessage: 'Failed to load' }))
    expect(createStirDrupalUpstreamError(new Error('timeout'), 'Failed to load'))
      .toEqual(expect.objectContaining({ statusCode: 502 }))
  })

  it('preserves stir_account user-facing 4xx contract errors', () => {
    expect(() => throwStirDrupalApiError({
      status: 422,
      data: {
        error: 'Password does not meet the configured policy.',
        errors: {
          password: 'Use at least 12 characters.',
        },
      },
    }, 'Registration failed')).toThrow(expect.objectContaining({
      statusCode: 422,
      statusMessage:
        'Password does not meet the configured policy. password: Use at least 12 characters.',
    }))
  })

  it('forwards the Drupal error code for a user-facing 4xx', () => {
    expect(() => throwStirDrupalApiError({
      status: 403,
      data: {
        error: 'Please verify your email address before signing in.',
        code: 'verification_required',
      },
    }, 'Invalid credentials', 401)).toThrow(expect.objectContaining({
      statusCode: 403,
      statusMessage: 'Please verify your email address before signing in.',
      data: { code: 'verification_required' },
    }))
  })

  it('does not forward codes from server errors or free-form values', () => {
    const thrown = (error: unknown): unknown => {
      try {
        throwStirDrupalApiError(error)
      } catch (caught) {
        return caught
      }
    }

    expect(thrown({ status: 500, data: { code: 'db_down' } }))
      .toHaveProperty('data', undefined)
    expect(thrown({ status: 401, data: { code: 'Stack trace: at /var/www' } }))
      .toHaveProperty('data', undefined)
  })

  it('leaves reporting a thrown failure to the Nitro error hook', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    const upstreamError = new Error('Drupal unavailable')
    const captureError = vi.fn()

    vi.stubGlobal('$fetch', {
      raw: vi.fn().mockRejectedValue(upstreamError),
    })
    vi.stubGlobal('useNitroApp', vi.fn().mockReturnValue({ captureError }))

    const { event } = createEvent()

    await expect(stirDrupalApiRequest(event, '/api/auth/session'))
      .rejects.toBe(upstreamError)
    expect(captureError).not.toHaveBeenCalled()
  })

  it('keeps the Drupal failure as the cause of the route error', () => {
    const upstream = { status: 500 }

    expect(createStirDrupalUpstreamError(upstream, 'Failed')).toHaveProperty('cause', upstream)
  })

  it('sends a GET with no answer once more and never repeats an answer', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const timedOut = Object.assign(new Error('no response'), { name: 'FetchError', cause: { name: 'TimeoutError' } })
    const answered = Object.assign(new Error('down'), { name: 'FetchError', status: 503 })
    const raw = vi.fn()
      .mockRejectedValueOnce(timedOut)
      .mockResolvedValueOnce({ status: 200, headers: new Headers(), _data: { ok: true } })
      .mockRejectedValueOnce(answered)

    vi.stubGlobal('$fetch', { raw })

    const { event } = createEvent()

    await expect(stirDrupalApiRequest(event, '/api/sitemap', { method: 'GET' })).resolves.toEqual({ ok: true })
    expect(raw.mock.calls.map(([, options]) => [options.retry, options.timeout])).toEqual([[false, 3_000], [false, expect.any(Number)]])
    expect(raw.mock.calls[1]?.[1].timeout).toBeGreaterThan(9_000)
    await expect(stirDrupalApiRequest(event, '/api/sitemap', { method: 'GET' })).rejects.toBe(answered)
    expect(raw).toHaveBeenCalledTimes(3)
  })
})
