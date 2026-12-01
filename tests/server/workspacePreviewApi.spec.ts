import { afterEach, describe, expect, it, vi } from 'vitest'
import stateHandler from '../../layers/core/server/api/workspace-preview.get'
import exitHandler from '../../layers/core/server/api/workspace-preview/exit.post'
import preview from '../../contracts/stir-tools/v1/fixtures/workspace-preview-preview.json'

describe('/api/workspace-preview', () => {
  const SESSION = `SSESS${'a'.repeat(32)}=visitor-session`
  const createEvent = (cookie?: string, method = 'GET') => ({
    context: {},
    method,
    node: {
      req: { method, headers: { 'sec-fetch-site': 'same-origin', ...(cookie ? { cookie } : {}) } },
      res: { getHeader: () => undefined, removeHeader: () => {}, setHeader: () => {} },
    },
  }) as never

  const stubDrupal = (raw: ReturnType<typeof vi.fn>) => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    vi.stubGlobal('$fetch', { raw })
  }

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('answers Live without asking Drupal when there is no session', async () => {
    const raw = vi.fn()

    stubDrupal(raw)

    await expect(stateHandler(createEvent())).resolves.toEqual({ active: false })
    expect(raw).not.toHaveBeenCalled()
  })

  it('asks Drupal with the visitor\'s session', async () => {
    const raw = vi.fn().mockResolvedValue({ _data: preview, headers: { getSetCookie: () => [] } })

    stubDrupal(raw)

    await expect(stateHandler(createEvent(SESSION))).resolves.toEqual(preview)
    expect(raw).toHaveBeenCalledWith(
      'https://cms.example.test/api/workspace-preview?_format=json',
      expect.objectContaining({ headers: expect.objectContaining({ cookie: SESSION }) }),
    )
  })

  it('reads a site without stir_workspaces as Live', async () => {
    stubDrupal(vi.fn().mockRejectedValue(Object.assign(new Error('Not Found'), {
      statusCode: 404,
      response: { status: 404, _data: {} },
    })))

    await expect(stateHandler(createEvent(SESSION))).resolves.toEqual({ active: false })
  })

  it('returns the visitor to Live through Drupal', async () => {
    const raw = vi.fn()
      // The CSRF token, then the exit.
      .mockResolvedValueOnce({ _data: 'csrf-token', headers: { getSetCookie: () => [] } })
      .mockResolvedValueOnce({ _data: { active: false }, headers: { getSetCookie: () => [] } })

    stubDrupal(raw)

    await expect(exitHandler(createEvent(SESSION, 'POST'))).resolves.toEqual({ active: false })
    expect(raw).toHaveBeenLastCalledWith(
      'https://cms.example.test/api/workspace-preview/exit?_format=json',
      expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ cookie: SESSION }) }),
    )
  })
})
