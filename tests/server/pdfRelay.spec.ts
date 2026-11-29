import { beforeEach, describe, expect, it, vi } from 'vitest'
import { stirDrupalApiFetch } from '../../layers/foundation/server/utils/stirDrupalApi'
import handler from '../../layers/theme/server/api/pdf.get'

vi.mock('../../layers/foundation/server/utils/stirDrupalApi', () => ({
  createStirDrupalUpstreamError: vi.fn((_error: unknown, statusMessage: string) =>
    Object.assign(new Error(statusMessage), { statusCode: 502 })),
  forwardStirDrupalCacheHeaders: vi.fn(),
  stirDrupalApiFetch: vi.fn(),
}))

const request = (src?: string) => {
  const headers = new Map<string, string>()
  const search = src === undefined ? '' : `?src=${encodeURIComponent(src)}`

  return {
    headers,
    event: {
      method: 'GET',
      path: `/api/pdf${search}`,
      node: {
        req: { url: `/api/pdf${search}`, headers: {} },
        res: {
          setHeader: (name: string, value: string) => headers.set(name.toLowerCase(), value),
          getHeader: (name: string) => headers.get(name.toLowerCase()),
        },
      },
    } as unknown as Parameters<typeof handler>[0],
  }
}

describe('PDF relay', () => {
  beforeEach(() => {
    vi.mocked(stirDrupalApiFetch).mockReset()
  })

  it('streams Drupal\'s PDF from the site\'s own origin', async () => {
    const body = new ReadableStream()

    vi.mocked(stirDrupalApiFetch).mockResolvedValue({
      _data: body,
      headers: new Headers({
        'content-type': 'application/pdf',
        'content-disposition': 'inline; filename=menu.pdf',
      }),
    } as never)

    const { event, headers } = request('/sites/default/files/menu.pdf')

    await expect(handler(event)).resolves.toBe(body)
    expect(stirDrupalApiFetch).toHaveBeenCalledWith(event, '/api/pdf', {
      method: 'GET',
      query: { src: '/sites/default/files/menu.pdf' },
      responseType: 'stream',
    })
    expect(headers.get('content-type')).toBe('application/pdf')
    expect(headers.get('content-disposition')).toBe('inline; filename=menu.pdf')
    expect(headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('refuses a missing or absolute source before calling Drupal', async () => {
    for (const src of [undefined, 'https://example.com/x.pdf']) {
      await expect(handler(request(src).event)).rejects.toMatchObject({ statusCode: 400 })
    }
    expect(stirDrupalApiFetch).not.toHaveBeenCalled()
  })
})
