import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { captureStirDrupalApiError, stirDrupalApiRequest } from '../../layers/foundation/server/utils/stirDrupalApi'
import {
  fetchGlobalSeo,
  fetchSiteIconHref,
  globalSeoIconHref,
  parseGlobalSeoResponse,
} from '../../layers/seo/server/utils/globalSeoApi'

vi.mock('../../layers/foundation/server/utils/stirDrupalApi', () => ({
  captureStirDrupalApiError: vi.fn(),
  stirDrupalApiRequest: vi.fn(),
}))

describe('globalSeoApi', () => {
  beforeEach(() => {
    vi.mocked(stirDrupalApiRequest).mockReset()
  })

  it('parses the synchronized producer fixture through the production boundary', () => {
    const fixture = JSON.parse(readFileSync(resolve(
      __dirname,
      '../../contracts/stir-tools/v1/fixtures/global-seo.json',
    ), 'utf8'))

    expect(parseGlobalSeoResponse(fixture)).toEqual(fixture)
  })

  it('rejects malformed attribute values before they reach Nuxt head', () => {
    expect(() => parseGlobalSeoResponse({
      lang: 'en',
      meta: [{ name: 'robots', content: true }],
      link: [],
    })).toThrow('Invalid Drupal global SEO contract at meta.0.content')
  })

  it('returns the contract payload from Drupal', async () => {
    const payload = { lang: 'en', meta: [], link: [] }

    vi.mocked(stirDrupalApiRequest).mockResolvedValue(payload)
    const event = {} as Parameters<typeof fetchGlobalSeo>[0]

    await expect(fetchGlobalSeo(event)).resolves.toEqual(payload)
    expect(stirDrupalApiRequest).toHaveBeenCalledWith(event, '/api/seo/global', {
      method: 'GET',
    })
  })

  it('preserves the stable optional-provider fallback', async () => {
    const failure = new Error('Unavailable')

    vi.mocked(stirDrupalApiRequest).mockRejectedValue(failure)
    const event = {} as Parameters<typeof fetchGlobalSeo>[0]

    await expect(fetchGlobalSeo(event)).resolves.toEqual({
      meta: [],
      link: [],
    })
    expect(captureStirDrupalApiError).toHaveBeenCalledWith(event, failure)
  })

  it('picks the Drupal icon for /favicon.ico, preferring .ico', () => {
    expect(globalSeoIconHref([
      { rel: 'canonical', href: '/' },
      { rel: 'icon', href: '/sites/default/files/meta/icon-32.png', sizes: '32x32' },
      { rel: 'shortcut icon', href: '/sites/default/files/meta/favicon.ico?v=2' },
    ])).toBe('/sites/default/files/meta/favicon.ico?v=2')
    expect(globalSeoIconHref([
      { rel: 'icon', href: 'https://cdn.example.com/icon.png' },
    ])).toBe('https://cdn.example.com/icon.png')
  })

  it('finds no icon when Drupal sets none or names an unsafe one', () => {
    expect(globalSeoIconHref([])).toBeNull()
    expect(globalSeoIconHref([
      { rel: 'apple-touch-icon', href: '/touch.png' },
      { rel: 'icon', href: '//evil.example.net/x.ico' },
      { rel: 'icon', href: 'javascript:alert(1)' },
    ])).toBeNull()
  })

  it('reads the /favicon.ico icon from the homepage metatags, without cookies', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: {} }))
    vi.mocked(stirDrupalApiRequest).mockResolvedValueOnce({
      metatags: {
        meta: [],
        link: [{ rel: 'icon', href: 'https://cdn.example.com/sites/default/files/favicon.ico' }],
      },
    })

    await expect(fetchSiteIconHref({} as never))
      .resolves.toBe('https://cdn.example.com/sites/default/files/favicon.ico')
    expect(vi.mocked(stirDrupalApiRequest)).toHaveBeenCalledWith({}, '/ce-api/', { method: 'GET' })
  })

  it('finds no icon when the homepage names none, and lets CMS failures throw', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: {} }))
    vi.mocked(stirDrupalApiRequest)
      .mockResolvedValueOnce({ content: {} })
      .mockRejectedValueOnce(new Error('timeout'))

    await expect(fetchSiteIconHref({} as never)).resolves.toBeNull()
    await expect(fetchSiteIconHref({} as never)).rejects.toThrow('timeout')
  })
})
