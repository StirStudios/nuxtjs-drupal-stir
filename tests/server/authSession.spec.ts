import { createApp, toWebHandler } from 'h3'
import { describe, expect, it, vi, afterEach } from 'vitest'
import sessionHandler from '../../layers/auth/server/api/auth/session.get'
import authenticatedSession from '../../contracts/stir-tools/v1/fixtures/auth-session-authenticated.json'

describe('/api/auth/session', () => {
  const mockEvent = {
    node: {
      req: {
        headers: {},
      },
    },
  } as never

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('maps authenticated Drupal session response', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    vi.stubGlobal('$fetch', {
      raw: vi.fn().mockResolvedValue({
        _data: {
          authenticated: true,
          uid: 10,
          name: 'Demo',
          mail: 'demo@example.test',
          roles: ['authenticated'],
        },
      }),
    })

    const response = await sessionHandler(mockEvent)

    expect(response).toEqual({
      authenticated: true,
      protectedAuthenticated: false,
      user: {
        uid: 10,
        name: 'Demo',
        mail: 'demo@example.test',
        roles: ['authenticated'],
      },
    })
  })

  it('keeps Drupal CSRF and logout tokens out of the client session', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: 'api-key',
      public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
    }))
    vi.stubGlobal('$fetch', {
      raw: vi.fn().mockResolvedValue({ _data: authenticatedSession }),
    })

    const response = await sessionHandler(mockEvent) as { user: Record<string, unknown> }

    expect(response.user).not.toHaveProperty('csrf_token')
    expect(response.user).not.toHaveProperty('logout_token')
    expect(response.user).not.toHaveProperty('session_name')
    expect(response.user).toMatchObject({
      uid: authenticatedSession.uid,
      account_name: authenticatedSession.account_name,
      capabilities: authenticatedSession.capabilities,
      profile_complete: true,
    })
  })

  describe('session cookies left by an earlier domain', () => {
    const current = `SSESS${'a'.repeat(32)}`
    const stale = `SSESS${'b'.repeat(32)}`

    const clearedBy = async (answer: Record<string, unknown>, cookie: string) => {
      vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
        apiKey: 'api-key',
        drupalSessionCookieNames: [`SSESS${'c'.repeat(32)}`],
        public: { drupalCe: { drupalBaseUrl: 'https://cms.example.test' } },
      }))
      vi.stubGlobal('$fetch', { raw: vi.fn().mockResolvedValue({ _data: answer }) })

      const response = await toWebHandler(createApp().use(sessionHandler))(
        new Request('https://www.example.test/api/auth/session', { headers: { cookie, host: 'www.example.test' } }),
      )

      return response.headers.getSetCookie()
    }

    it('deletes them for the host and its parent domains once signed out', async () => {
      const cleared = await clearedBy({ authenticated: false, session_name: current }, `${stale}=old; theme=dark`)

      expect(cleared).toHaveLength(3)
      expect(cleared.every(value => value.startsWith(`${stale}=;`) && value.includes('Max-Age=0'))).toBe(true)
      expect(cleared.map(value => /Domain=([^;]+)/.exec(value)?.[1])).toEqual([undefined, 'www.example.test', 'example.test'])
    })

    it.each([
      ['the site\'s own cookie', { authenticated: false, session_name: current }, `${current}=form-draft`],
      ['its HTTP counterpart', { authenticated: false, session_name: current.slice(1) }, `${current}=login`],
      ['a configured cookie', { authenticated: false, session_name: current }, `SSESS${'c'.repeat(32)}=other`],
      ['every cookie while signed in', { authenticated: true, session_name: current }, `${stale}=old`],
      ['every cookie when Drupal does not name its own', { authenticated: false }, `${stale}=old`],
    ])('keeps %s', async (_label, answer, cookie) => {
      expect(await clearedBy(answer, cookie)).toEqual([])
    })
  })

  it('returns unauthenticated payload when Drupal base URL is missing', async () => {
    vi.stubGlobal('useRuntimeConfig', vi.fn().mockReturnValue({
      apiKey: '',
      public: { drupalCe: { drupalBaseUrl: '' } },
    }))

    const response = await sessionHandler(mockEvent)

    expect(response).toEqual({
      authenticated: false,
      protectedAuthenticated: false,
      user: null,
    })
  })
})
