import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { useRouter } from '#app'
import { h, ref } from 'vue'
import AuthPage from '../../../layers/auth/app/components/Auth/AuthPage.vue'
import DefaultLayout from '../../../layers/theme/app/layouts/default.vue'
import AuthStatusPanel from '../../../layers/auth/app/components/Auth/AuthStatusPanel.vue'

const state = vi.hoisted(() => ({
  appConfig: {
    colorMode: {
      forced: false,
      preference: 'system',
      showToggle: true,
      lightRoutes: [],
      darkRoutes: [],
    },
    icon: {
      provider: 'local',
    },
    stirTheme: {},
    ui: {
      colors: {
        neutral: 'slate',
        primary: 'green',
      },
      prefix: 'ui',
    },
  } as Record<string, unknown>,
  auth: {} as Record<string, unknown>,
  imageResolver: vi.fn((source: string) => `/_ipx/test/${source}`),
}))

mockNuxtImport('useAppConfig', () => () => state.appConfig)
mockNuxtImport('useAuthConfig', () => () => ({
  auth: ref(state.auth),
  accountsEnabled: computed(() => typeof state.auth.version === 'number' && state.auth.accountsEnabled !== false),
  status: ref('success'),
  ensureLoaded: async () => {},
}))
mockNuxtImport('useImage', () => () => state.imageResolver)

describe('AuthPage', () => {
  beforeEach(async () => {
    state.auth = {}
    state.imageResolver.mockClear()
    state.appConfig = {
      colorMode: {
        forced: false,
        preference: 'system',
        showToggle: true,
        lightRoutes: [],
        darkRoutes: [],
      },
      ui: {
        colors: {
          neutral: 'slate',
          primary: 'green',
        },
        prefix: 'ui',
      },
      icon: {
        provider: 'local',
      },
      stirTheme: {
        auth: {
          backgroundImage: 'https://example.com/global-auth.jpg',
          layout: 'page-split',
        },
      },
    }

    await useRouter().replace('/auth/login')
  })

  it('uses the configured global auth theme layout', async () => {
    const wrapper = await mountSuspended(AuthPage, {
      slots: {
        default: '<div>Auth form</div>',
      },
    })

    expect(wrapper.find('.grid').exists()).toBe(true)

    const imagePanel = wrapper.find('[aria-hidden="true"]')

    expect(imagePanel.attributes('style')).toContain('/_ipx/')
    expect(imagePanel.attributes('style')).toContain('https://example.com/global-auth.jpg')
    expect(state.imageResolver).toHaveBeenCalledWith(
      'https://example.com/global-auth.jpg',
      {
        width: 1920,
        quality: 80,
        format: 'webp',
      },
    )
    wrapper.unmount()
  })

  it('shows the studio side by default on account pages', async () => {
    state.appConfig.stirTheme = { auth: {} }

    const wrapper = await mountSuspended(AuthPage, {
      slots: { default: '<div>Auth form</div>' },
    })

    expect(wrapper.get('.auth-studio').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('main').text()).toBe('Auth form')
    wrapper.unmount()
  })

  it.each([
    ['its own layout', '/auth/login', { layout: 'card' }],
    ['its own photo', '/auth/login', { backgroundImage: 'https://example.com/a.jpg' }],
    ['its own header', '/auth/login', { chrome: 'header' }],
    ['the visitors\' password gate', '/auth/protected', {}],
  ])('keeps the card for %s', async (_name, path, auth) => {
    state.appConfig.stirTheme = { auth }
    await useRouter().replace(path)

    const wrapper = await mountSuspended(AuthPage, {
      slots: { default: '<div>Auth form</div>' },
      route: path,
    })

    expect(wrapper.find('.auth-studio').exists()).toBe(false)
    wrapper.unmount()
  })

  it('renders the semantic card canvas without project overrides', async () => {
    state.appConfig.stirTheme = { auth: { layout: 'card' } }

    const wrapper = await mountSuspended(AuthPage, {
      slots: {
        default: '<div>Auth form</div>',
      },
    })

    const canvas = wrapper.find('[role="presentation"]')
    const main = wrapper.find('main')

    expect(canvas.classes()).toContain('bg-muted/50')
    expect(canvas.findAll('[aria-hidden="true"]')).toHaveLength(2)
    expect(main.attributes()).toMatchObject({
      id: 'main-content',
      role: 'main',
      tabindex: '-1',
    })
    wrapper.unmount()
  })

  it('allows the auth theme to replace the canvas and disable decoration', async () => {
    state.appConfig.stirTheme = {
      auth: {
        backgroundClass: 'bg-elevated',
        showBackgroundDecoration: false,
        layout: 'card',
      },
    }

    const wrapper = await mountSuspended(AuthPage, {
      slots: {
        default: '<div>Auth form</div>',
      },
    })

    const canvas = wrapper.find('[role="presentation"]')

    expect(canvas.classes()).toContain('bg-elevated')
    expect(canvas.findAll('[aria-hidden="true"]')).toHaveLength(0)
    wrapper.unmount()
  })

  describe('site chrome', () => {
    const mountAuth = () => mountSuspended(AuthPage, {
      slots: { default: '<div>Auth form</div>' },
    })

    it.each([
      [undefined, true],
      ['none', true],
      ['header', false],
      ['full', false],
    ])('owns <main> only without chrome (%s)', async (chrome, ownsMain) => {
      state.appConfig.stirTheme = { auth: { chrome } }

      const wrapper = await mountAuth()

      // With chrome, the site layout app.vue renders owns <main>.
      expect(wrapper.find('main').exists()).toBe(ownsMain)
      wrapper.unmount()
    })

    it('fills the viewport under a fixed header and marks a full-bleed background', async () => {
      state.appConfig.stirTheme = {
        auth: { chrome: 'header', layout: 'card', backgroundImage: 'https://example.com/gate.jpg' },
      }

      const wrapper = await mountAuth()
      const canvas = wrapper.get('[role="presentation"]')

      expect(canvas.classes()).toEqual(expect.arrayContaining(['min-h-dvh', 'auth-background']))
      wrapper.unmount()
    })

    it('leaves room for the sticky header its layout provides', async () => {
      state.appConfig.stirTheme = { auth: { chrome: 'header' } }

      const wrapper = await mountSuspended(AuthPage, {
        slots: { default: '<div>Auth form</div>' },
        global: { provide: { stirHeaderMode: ref('sticky') } },
      })

      expect(wrapper.get('[role="presentation"]').classes())
        .toContain('min-h-[calc(100dvh-var(--ui-header-height))]')
      wrapper.unmount()
    })

    it('takes the sticky header mode from the default layout', async () => {
      state.appConfig.stirTheme = {
        auth: { chrome: 'header' },
        routeHero: { enabled: false },
        navigation: { mode: 'sticky' },
      }

      const wrapper = await mountSuspended(DefaultLayout, {
        slots: { default: () => h(AuthPage, null, { default: () => 'Auth form' }) },
        global: { stubs: { AppHeader: true, SiteMessages: true, LazyAppFooter: true } },
      })

      expect(wrapper.get('[role="presentation"]').classes())
        .toContain('min-h-[calc(100dvh-var(--ui-header-height))]')
      wrapper.unmount()
    })

    it('lets the default layout drop its footer', async () => {
      state.appConfig.stirTheme = { routeHero: { enabled: false }, navigation: { mode: 'fixed' } }
      const stubs = { AppHeader: true, SiteMessages: true, AppFooter: { template: '<footer data-test-footer />' }, LazyAppFooter: { template: '<footer data-test-footer />' } }

      const withFooter = await mountSuspended(DefaultLayout, { global: { stubs } })
      const withoutFooter = await mountSuspended(DefaultLayout, { props: { footer: false }, global: { stubs } })

      expect(withFooter.find('[data-test-footer]').exists()).toBe(true)
      expect(withoutFooter.find('[data-test-footer]').exists()).toBe(false)
      withFooter.unmount()
      withoutFooter.unmount()
    })
  })

  it('styles auth titles from stirTheme.auth.titleClass', async () => {
    state.appConfig.stirTheme = { auth: { titleClass: 'font-heading text-4xl font-light uppercase' } }

    const wrapper = await mountSuspended(AuthStatusPanel, {
      props: { title: 'Verified', description: 'All set.' },
    })
    const title = wrapper.get('h1')

    expect(title.classes()).toEqual(expect.arrayContaining(['font-heading', 'text-4xl', 'font-light', 'uppercase']))
    expect(title.classes().some(name => name.endsWith('!'))).toBe(false)
    wrapper.unmount()
  })
})
