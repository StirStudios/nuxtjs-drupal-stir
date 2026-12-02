import { afterEach, describe, expect, it, vi } from 'vitest'
import previewLink from '../../layers/core/server/routes/workspace-preview/[id].get'

describe('/workspace-preview/:id', () => {
  const headers = new Map<string, string | string[]>()
  const createEvent = (id: string) => ({
    context: { params: { id } },
    method: 'GET',
    node: {
      req: { method: 'GET', headers: {} },
      res: {
        statusCode: 200,
        getHeader: (name: string) => headers.get(name.toLowerCase()),
        setHeader: (name: string, value: string | string[]) => { headers.set(name.toLowerCase(), value) },
        removeHeader: (name: string) => { headers.delete(name.toLowerCase()) },
        end: vi.fn(),
      },
    },
  }) as never

  const stubDrupal = (raw: ReturnType<typeof vi.fn>) => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    vi.stubGlobal('$fetch', { raw })
  }

  const session = `SSESS${'a'.repeat(32)}=visitor; path=/; domain=.example.test; HttpOnly; secure`

  afterEach(() => {
    headers.clear()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('starts the preview through Drupal and lands on the public page', async () => {
    const raw = vi.fn().mockResolvedValue({
      status: 302,
      headers: new Headers([['location', 'https://cms.example.test/pricing'], ['set-cookie', session]]),
    })

    stubDrupal(raw)

    await previewLink(createEvent('WrwMqOpAJWEY'))

    expect(raw).toHaveBeenCalledWith('https://cms.example.test/workspace-preview/WrwMqOpAJWEY', expect.objectContaining({ redirect: 'manual' }))
    expect(headers.get('location')).toBe('/pricing')
    expect(String(headers.get('set-cookie'))).toContain(`SSESS${'a'.repeat(32)}=visitor`)
    expect(headers.get('cache-control')).toBe('private, no-store')
  })

  it('refuses odd ids and keeps redirects on this site', async () => {
    const raw = vi.fn().mockResolvedValue({ status: 302, headers: new Headers([['location', '//evil.test/x']]) })

    stubDrupal(raw)

    await previewLink(createEvent('../admin'))
    expect(raw).not.toHaveBeenCalled()
    expect(headers.get('location')).toBe('/')

    // Only the path is kept, so another host cannot be reached.
    await previewLink(createEvent('abc'))
    expect(headers.get('location')).toBe('/x')
  })

  it('goes home when Drupal cannot be reached', async () => {
    stubDrupal(vi.fn().mockRejectedValue(new Error('down')))

    await previewLink(createEvent('abc'))
    expect(headers.get('location')).toBe('/')
  })
})
