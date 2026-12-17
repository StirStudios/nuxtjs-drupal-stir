import { createApp, defineEventHandler, toWebHandler } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import drupalSessionNoSsr from '../../layers/foundation/server/middleware/drupal-session-no-ssr'
import { isStirDrupalSignedIn } from '../../layers/foundation/server/utils/drupalSession'

const SESSION = `SSESS${'a'.repeat(32)}`
const PRIVATE = 'private, no-store, max-age=0'

const visit = async (
  cookie: string,
  answer: () => Promise<unknown> = async () => ({ authenticated: true }),
  { path = '/account', setCookie = '' } = {},
) => {
  const raw = vi.fn(async (_url: string, _options: { headers: Record<string, string> }) => ({
    _data: await answer(),
    headers: new Headers(setCookie ? { 'set-cookie': setCookie } : {}),
    status: 200,
  }))

  vi.stubGlobal('$fetch', { raw })
  vi.stubGlobal('useRuntimeConfig', () => ({
    apiKey: 'api-key',
    drupalSessionCookieNames: ['custom_drupal_session'],
    public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
  }))

  const app = createApp()
    .use(drupalSessionNoSsr)
    .use(defineEventHandler(async (event) => {
      // A later check in the same request reuses the first answer.
      if (path === '/account') await isStirDrupalSignedIn(event)

      return { ssr: event.context.nuxt?.noSSR !== true }
    }))
  const response = await toWebHandler(app)(
    new Request(`https://www.example.test${path}`, { headers: { cookie } }),
  )

  return {
    ...await response.json() as { ssr: boolean },
    cacheControl: response.headers.get('cache-control'),
    raw,
    setCookies: response.headers.getSetCookie(),
  }
}

describe('Drupal session SSR safeguard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each([SESSION, 'custom_drupal_session'])('renders a signed-in visitor in the browser (%s)', async (name) => {
    const result = await visit(`${name}=login; theme=dark`)

    expect(result).toMatchObject({ cacheControl: PRIVATE, ssr: false })
    expect(result.raw).toHaveBeenCalledOnce()
    expect(result.raw.mock.calls[0]?.[0]).toContain('/api/auth/session')
    expect(result.raw.mock.calls[0]?.[1].headers.cookie).toBe(`${name}=login`)
  })

  it('renders on the server, uncached, when Drupal says the visitor is signed out', async () => {
    const result = await visit(`${SESSION}=old`, async () => ({ authenticated: false }))

    expect(result).toMatchObject({ cacheControl: PRIVATE, setCookies: [], ssr: true })
  })

  it('passes on Drupal\'s removal of its own dead cookie', async () => {
    const removal = `${SESSION}=deleted; Max-Age=0; path=/`
    const result = await visit(`${SESSION}=old`, async () => ({ authenticated: false }), { setCookie: removal })

    expect(result.setCookies).toEqual([removal])
  })

  it.each([
    ['fails', async () => { throw new Error('unreachable') }],
    ['sends something else', async () => '<html></html>'],
    ['sends nothing', async () => undefined],
  ])('keeps the visitor out of SSR when Drupal %s', async (_label, answer) => {
    expect(await visit(`${SESSION}=login`, answer)).toMatchObject({ cacheControl: PRIVATE, ssr: false })
  })

  it.each([
    ['no session cookie', 'SSESS=short; SSESS_tracking=value', '/account'],
    ['an asset', `${SESSION}=login`, '/_nuxt/entry.js'],
  ])('never asks Drupal for %s', async (_label, cookie, path) => {
    const result = await visit(cookie, undefined, { path })

    expect(result).toMatchObject({ cacheControl: null, ssr: true })
    expect(result.raw).not.toHaveBeenCalled()
  })
})
