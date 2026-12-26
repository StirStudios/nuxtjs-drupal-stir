import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { createPage, fetch, setup, url } from '@nuxt/test-utils/e2e'

// Pins how shared UI follows Drupal pages during client navigation. Shared UI outside the page must
// keep the outgoing page until the destination renders: never the next
// page early and never an empty page.
const SLOW_PAGE_DELAY_MS = 1200

const pageFixture = (title: string, body: string, link?: { url: string, title: string }) => ({
  title,
  breadcrumbs: [{ frontpage: true, url: '/', label: 'Home' }],
  metatags: { meta: [], link: [], jsonld: [] },
  content_format: 'json',
  content: {
    element: 'node-page',
    props: { title, type: 'page', hideTitle: true },
    slots: {
      hero: [],
      section: [
        { element: 'paragraph-text', props: { id: `${title}-text`, uuid: `${title}-text`, text: `<p id="page-body">${body}</p>` } },
        ...(link
          ? [{ element: 'paragraph-button', props: { id: `${title}-button`, uuid: `${title}-button`, link } }]
          : []),
      ],
    },
  },
  page_layout: 'default',
  footer_menu: [],
  site_info: { name: 'Fixture site', slogan: '', mail: '' },
  current_user: { id: 0, name: 'Anonymous', roles: ['anonymous'], capabilities: { editorialUi: false, adminMenu: false } },
  local_tasks: [],
  messages: [],
})

const drupalHeroFixture = (title: string, body: string) => {
  const page = pageFixture(title, body)

  return { ...page, content: { ...page.content, props: { title, type: 'page' } } }
}

const linkFixture = { element: 'field-link', linkUri: 'https://example.com', linkResolvableUri: 'https://example.com', content: 'https://example.com' }
const carouselFixture = (presentation: string) => ({
  element: 'paragraph-carousel',
  props: { id: presentation, uuid: presentation, presentation, header: `Partners ${presentation}` },
  slots: {
    items: ['a', 'b', 'c'].map(name => ({
      element: 'paragraph-carousel-item',
      props: { id: name, uuid: name, link: linkFixture },
      slots: { media: [{ element: 'media-image', props: { type: 'image', src: '/logo.png', alt: name, width: 300, height: 200 } }] },
    })),
  },
})
const noticeFixture = (text: string) => [{ element: 'paragraph-text', props: { id: 'notice', uuid: 'notice', text: `<p class="notice">${text}</p>` } }]

// What app context sends for each page's top region.
const topBlocks: Record<string, unknown[]> = {
  '/notice-one': noticeFixture('Notice one'),
  '/notice-two': noticeFixture('Notice two'),
}

const pages: Record<string, unknown> = {
  '/carousels': {
    ...pageFixture('Carousels', 'Carousels body'),
    content: {
      element: 'node-page',
      props: { title: 'Carousels', type: 'page', hideTitle: true },
      slots: { hero: [], section: [carouselFixture('carousel'), carouselFixture('marquee')] },
    },
  },
  '/notice-one': pageFixture('Notice one', 'One body'),
  '/notice-two': pageFixture('Notice two', 'Two body'),
  '/notice-none': pageFixture('No notice', 'None body'),
  // Their heroes come from the fixture's app.config.ts.
  '/short-hero': pageFixture('Short', 'Short body', { url: '/tall-hero', title: 'Go to tall' }),
  '/other-hero': pageFixture('Other', 'Other body'),
  // Its hero comes from the Drupal page itself, not from app.config.ts.
  '/drupal-hero': drupalHeroFixture('Drupal', 'Drupal body'),
  // Like a detail page: Drupal renders it and the layout draws no hero.
  '/no-hero': {
    ...pageFixture('Plain', 'Plain body'),
    content: { ...pageFixture('Plain', 'Plain body').content, element: 'node-detail' },
  },
  '/tall-hero': pageFixture('Tall', 'Tall body', { url: '/short-hero', title: 'Go to short' }),
  '/first': pageFixture('First', 'First page body', { url: '/second', title: 'Go to second' }),
  '/second': pageFixture('Second', 'Second page body', { url: '/old-path', title: 'Go to old path' }),
  '/broken-section': {
    ...pageFixture('Broken section', 'Survives the broken section'),
    content: {
      element: 'node-page',
      props: { title: 'Broken section', type: 'page', hideTitle: true },
      slots: {
        hero: [],
        section: [
          { element: 'paragraph-broken', props: { id: 'broken', uuid: 'broken' } },
          { element: 'paragraph-text', props: { id: 'survivor', uuid: 'survivor', text: '<p id="page-body">Survives the broken section</p>' } },
        ],
      },
    },
  },
  '/old-path': {
    ...pageFixture('', ''),
    content: { props: [], slots: { section: [], hero: [] } },
    redirect: { external: false, url: '/first', statusCode: 301 },
  },
}

const menuItemFixture = { key: 'menu-link', title: 'Menu link', relative: '/first', enabled: true, options: {} }

const pageRequests: string[] = []

const drupalFixtureServer = createServer((request, response) => {
  const { pathname: path, searchParams } = new URL(request.url || '/', 'http://127.0.0.1')
  const pagePath = path.replace(/^\/ce-api/, '') || '/'

  if (path.startsWith('/ce-api')) pageRequests.push(pagePath)

  if (path === '/api/app-context') {
    const blocks = topBlocks[searchParams.get('path') ?? '']

    // Slow enough that a region that empties while it waits is painted.
    setTimeout(() => {
      response.writeHead(200, { 'content-type': 'application/json', 'x-cache-tags': 'config:system.site' })
      response.end(JSON.stringify({ blocks: blocks ? { top: blocks } : {}, footer_menu: [], site_info: { name: 'Fixture site', mail: '', slogan: '' } }))
    }, blocks ? 200 : 0)
    return
  }
  if (path.includes('/api/menu_items/') || path.startsWith('/api/')) {
    response.writeHead(200, { 'content-type': 'application/json', 'x-cache-tags': 'config:system.menu.main' })
    response.end(path.includes('/api/menu_items/') ? JSON.stringify([menuItemFixture]) : '{}')
    return
  }

  const payload = pages[pagePath]
  const send = () => {
    response.writeHead(payload ? 200 : 404, { 'content-type': 'application/json' })
    response.end(JSON.stringify(payload ?? { ...pageFixture('Page not found', 'Missing'), content: { element: 'drupal-markup', slots: { default: 'Missing' }, props: [] } }))
  }

  if (pagePath === '/second' || pagePath === '/tall-hero') setTimeout(send, SLOW_PAGE_DELAY_MS)
  else send()
})

await new Promise<void>((resolve, reject) => {
  drupalFixtureServer.once('error', reject)
  drupalFixtureServer.listen(0, '127.0.0.1', resolve)
})

const address = drupalFixtureServer.address()

if (!address || typeof address === 'string') {
  throw new Error('Unable to start the Drupal fixture server.')
}

const drupalFixtureUrl = `http://127.0.0.1:${address.port}`
const browserEnabled = process.env.CI === 'true' || process.env.STIR_E2E_BROWSER === 'true'
const originalDrupalUrl = process.env.DRUPAL_URL

process.env.DRUPAL_URL = drupalFixtureUrl

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    drupalFixtureServer.close(error => error ? reject(error) : resolve())
  })
  if (originalDrupalUrl === undefined) Reflect.deleteProperty(process.env, 'DRUPAL_URL')
  else process.env.DRUPAL_URL = originalDrupalUrl
})

describe('Drupal page navigation', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('../../fixtures/navigation-consumer', import.meta.url)),
    setupTimeout: 300_000,
    browser: browserEnabled,
    env: {
      DRUPAL_API_KEY: 'fixture-api-key',
      DRUPAL_URL: drupalFixtureUrl,
      NUXT_SITE_NAME: 'Configured name',
      NUXT_SITE_URL: 'http://127.0.0.1',
      NUXT_INDEXABLE: 'false',
    },
    nuxtConfig: {
      sourcemap: { client: false, server: false },
      vite: { build: { sourcemap: false } },
    },
  })

  it('drops a paragraph that throws while server-rendering and keeps the page', async () => {
    const response = await fetch('/broken-section')
    const html = await response.text()

    expect(response.status).toBe(200)
    expect(html).toContain('Survives the broken section')
    expect(html).not.toContain('Never rendered')
  })

  it('renders the shared probe and page on the server', async () => {
    const html = await (await fetch('/first')).text()

    expect(html).toContain('<p id="shared-title">First</p>')
    expect(html).toContain('First page body')
  })

  it('names the site from NUXT_SITE_NAME when Drupal publishes no name', async () => {
    expect(await (await fetch('/first')).text()).toContain('<p id="site-name">Configured name</p>')
  })

  // The browser has no nuxt-site-config plugin, and a signed-in page no SSR.
  it.runIf(browserEnabled)('keeps the configured site name in the browser, with and without SSR', async () => {
    for (const cookie of ['', `SESS${'a'.repeat(32)}=signed-in`]) {
      const page = await createPage()

      await page.setExtraHTTPHeaders(cookie ? { cookie } : {})
      const response = await page.goto(url('/first'), { waitUntil: 'networkidle' })

      await page.waitForFunction(() => Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__))

      expect((await response!.text()).includes('id="site-name"'), cookie).toBe(!cookie)
      expect(await page.textContent('#site-name'), cookie).toBe('Configured name')
      await page.close()
    }
  })

  // Nuxt's own request fetch must reach the cache-tags plugin, or saving
  // what the page shows in Drupal leaves the page in Varnish.
  it('gives a page the cache tags of what it fetched while rendering', async () => {
    const tags = (await fetch('/nuxt-page')).headers.get('x-cache-tags')?.split(' ')

    // A JSON handler, and a proxied route through useMenu().
    expect(tags).toContain('config:system.site')
    expect(tags).toContain('config:system.menu.main')
  })

  // Signed in, the browser fetches the menu itself, with its own fetch library.
  it.runIf(browserEnabled)('shows a menu to visitors and to signed-in accounts', async () => {
    for (const cookie of ['', `SESS${'a'.repeat(32)}=signed-in`]) {
      const page = await createPage()

      await page.setExtraHTTPHeaders(cookie ? { cookie } : {})
      const response = await page.goto(url('/nuxt-page'), { waitUntil: 'networkidle' })

      expect((await response!.text()).includes('id="menu-title"'), cookie).toBe(!cookie)
      expect(await page.textContent('#menu-title'), cookie).toBe('Menu link')
      await page.close()
    }
  })

  it('answers a Drupal redirect on the server', async () => {
    const response = await fetch('/old-path', { redirect: 'manual' })

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('/first')
  })

  it('answers 404 for a missing Drupal page, asking Drupal once', async () => {
    pageRequests.length = 0

    expect((await fetch('/missing-page')).status).toBe(404)
    // The layout middleware, the page and the error render share one answer.
    expect(pageRequests.filter(path => path === '/missing-page')).toHaveLength(1)
  })

  it.runIf(browserEnabled)('keeps shared UI on the outgoing page until the destination renders', async () => {
    const page = await createPage()

    await page.goto(url('/first'), { waitUntil: 'networkidle' })
    await page.waitForFunction(() => Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__))
    expect(await page.textContent('#shared-title')).toBe('First')

    // Record every DOM state the visitor could see during the navigation.
    await page.evaluate(() => {
      const samples: Array<[string, string]> = []
      const sample = () => samples.push([
        document.querySelector('#shared-title')?.textContent ?? '',
        document.querySelector('#page-body')?.textContent ?? '',
      ])

      new MutationObserver(sample).observe(document.body, { subtree: true, childList: true, characterData: true })
      Object.assign(window, { navigationSamples: samples })
    })

    await page.getByRole('link', { name: 'Go to second' }).click()
    await page.waitForTimeout(SLOW_PAGE_DELAY_MS / 2)
    expect(await page.textContent('#shared-title')).toBe('First')
    expect(await page.textContent('#page-body')).toBe('First page body')

    await page.waitForFunction(() => document.querySelector('#page-body')?.textContent === 'Second page body')
    await page.waitForFunction(() => document.querySelector('#shared-title')?.textContent === 'Second')

    const samples = await page.evaluate(() => (window as unknown as { navigationSamples: Array<[string, string]> }).navigationSamples)

    for (const [shared, body] of samples) {
      expect(shared, 'shared UI never shows an empty page').not.toBe('(empty)')
      if (body === 'First page body') expect(shared, 'shared UI never runs ahead of the page').toBe('First')
    }

    await page.goBack()
    await page.waitForFunction(() => document.querySelector('#page-body')?.textContent === 'First page body')
    expect(await page.textContent('#shared-title')).toBe('First')

    await page.goForward()
    await page.waitForFunction(() => document.querySelector('#shared-title')?.textContent === 'Second')

    // A Drupal redirect during client navigation lands on its target.
    await page.getByRole('link', { name: 'Go to old path' }).click()
    await page.waitForURL(url('/first'))
    await page.waitForFunction(() => document.querySelector('#page-body')?.textContent === 'First page body')
    expect(await page.textContent('#shared-title')).toBe('First')
    await page.close()
  }, 60_000)
  it.runIf(browserEnabled)('changes the layout\'s hero with the page, moving nothing', async () => {
    const page = await createPage()

    await page.goto(url('/short-hero'), { waitUntil: 'networkidle' })
    await page.waitForFunction(() => Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__))

    // What each painted frame shows, and every layout shift, including those
    // browsers forgive within 500 ms of a click.
    await page.evaluate(() => {
      const frames: Array<[string, string]> = []
      const shifts: number[] = []
      const sample = () => {
        frames.push([
          document.querySelector('section.route-hero h1')?.textContent?.trim() ?? '',
          document.querySelector('#page-body')?.textContent?.replace(' body', '') ?? '',
        ])
        requestAnimationFrame(sample)
      }

      requestAnimationFrame(sample)
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) shifts.push((entry as unknown as { value: number }).value)
      }).observe({ type: 'layout-shift' })
      Object.assign(window, { heroFrames: frames, heroShifts: shifts })
    })
    const heroHeight = () => page.evaluate(() =>
      document.querySelector('section.route-hero h1')!.closest('section')!.getBoundingClientRect().height)
    const arriveAt = async (title: string) => {
      await page.waitForFunction(expected => document.querySelector('#page-body')?.textContent === `${expected} body`, title)
      await page.waitForTimeout(500)
    }
    const shortHeight = await heroHeight()

    await page.getByRole('link', { name: 'Go to tall' }).click()
    await arriveAt('Tall')
    // Heroes of one height would hide a shift.
    expect(await heroHeight()).toBeGreaterThan(shortHeight + 50)

    await page.goBack()
    await arriveAt('Short')
    await page.goForward()
    await arriveAt('Tall')

    await page.goBack()
    await arriveAt('Short')

    // A second click before the slow page arrives: its hero is never shown.
    const framesBefore = await page.evaluate(() => (window as unknown as { heroFrames: unknown[] }).heroFrames.length)

    await page.getByRole('link', { name: 'Go to tall' }).click()
    await page.waitForTimeout(SLOW_PAGE_DELAY_MS / 4)
    await page.evaluate(() => {
      const root = document.querySelector('#__nuxt') as unknown as { __vue_app__: { $nuxt: { $router: { push: (path: string) => unknown } } } }

      void root.__vue_app__.$nuxt.$router.push('/other-hero')
    })
    await arriveAt('Other')
    await page.waitForTimeout(SLOW_PAGE_DELAY_MS)
    const superseded = await page.evaluate(() => (window as unknown as { heroFrames: unknown[] }).heroFrames.length)

    // A Drupal page without a hero, then a Nuxt page, which keeps that Drupal
    // page as the last one, then a Drupal page that draws its own hero.
    for (const [path, title] of [['/no-hero', 'Plain'], ['/nuxt-page', 'Nuxt page'], ['/drupal-hero', 'Drupal'], ['/short-hero', 'Short']] as const) {
      await page.evaluate((to) => {
        const root = document.querySelector('#__nuxt') as unknown as { __vue_app__: { $nuxt: { $router: { push: (path: string) => unknown } } } }

        void root.__vue_app__.$nuxt.$router.push(to)
      }, path)
      await arriveAt(title)
    }

    const { frames, shifts } = await page.evaluate(() => {
      const { heroFrames, heroShifts } = window as unknown as { heroFrames: Array<[string, string]>, heroShifts: number[] }

      return { frames: heroFrames, shifts: heroShifts }
    })

    expect(frames.filter(([hero, body]) => hero !== (body === 'Plain' ? '' : body)), 'hero and page always match').toEqual([])
    expect(new Set(frames.slice(framesBefore, superseded).map(([hero]) => hero))).toEqual(new Set(['Short', 'Other']))
    expect(shifts.reduce((total, value) => total + value, 0)).toBeLessThan(0.01)
    await page.close()
  }, 60_000)

  it.runIf(browserEnabled)('keeps a region\'s blocks until the next page\'s arrive', async () => {
    const page = await createPage()

    await page.goto(url('/notice-one'), { waitUntil: 'networkidle' })
    await page.waitForFunction(() => Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__))
    expect(await page.textContent('.notice')).toBe('Notice one')

    await page.evaluate(() => {
      const notices: string[] = []
      const sample = () => {
        notices.push(document.querySelector('.notice')?.textContent ?? '')
        requestAnimationFrame(sample)
      }

      requestAnimationFrame(sample)
      Object.assign(window, { notices })
    })
    const push = (path: string) => page.evaluate((to) => {
      const root = document.querySelector('#__nuxt') as unknown as { __vue_app__: { $nuxt: { $router: { push: (path: string) => unknown } } } }

      void root.__vue_app__.$nuxt.$router.push(to)
    }, path)

    await push('/notice-two')
    await page.waitForFunction(() => document.querySelector('.notice')?.textContent === 'Notice two')
    expect(new Set(await page.evaluate(() => (window as unknown as { notices: string[] }).notices)))
      .toEqual(new Set(['Notice one', 'Notice two']))

    await push('/notice-none')
    await page.waitForFunction(() => document.querySelector('#page-body')?.textContent === 'None body')
    await page.waitForFunction(() => !document.querySelector('.notice'))
    await page.close()
  }, 60_000)

  it.runIf(browserEnabled)('hydrates carousels for visitors who ask for reduced motion', async () => {
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      const page = await createPage(undefined, { reducedMotion })
      const messages: string[] = []

      page.on('console', message => messages.push(message.text()))
      await page.goto(url('/carousels'), { waitUntil: 'networkidle' })
      await page.waitForFunction(() => Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__))
      await page.waitForTimeout(500)

      expect(messages.filter(text => /hydration/i.test(text)), reducedMotion).toEqual([])
      expect(await page.getByRole('button', { name: /^Pause/ }).count(), reducedMotion).toBe(reducedMotion === 'reduce' ? 0 : 2)
      await page.close()
    }
  }, 60_000)

  it.runIf(browserEnabled)('gives a linked image without a label a width', async () => {
    const page = await createPage()

    await page.goto(url('/carousels'), { waitUntil: 'networkidle' })
    const widths = (selector: string) => page.evaluate(target =>
      [...document.querySelectorAll(`${target} a > .media`)].map(media => ({
        media: media.getBoundingClientRect().width,
        link: media.parentElement!.getBoundingClientRect().width,
      })), selector)
    const slides = await widths('.stir-carousel')
    const marquee = await widths('.stir-marquee')

    expect(slides.length).toBeGreaterThan(0)
    expect(marquee.length).toBeGreaterThan(0)
    for (const { media, link } of slides) {
      expect(link).toBeGreaterThan(100)
      expect(media).toBe(link)
    }
    for (const { media } of marquee) expect(media).toBe(176)
    await page.close()
  }, 60_000)

  it.runIf(browserEnabled)('never shows an empty dropdown after one of its links is clicked', async () => {
    const page = await createPage()

    await page.goto(url('/first'), { waitUntil: 'networkidle' })
    await page.waitForFunction(() => Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__))
    await page.getByRole('button', { name: 'Menu' }).hover()
    await page.getByRole('link', { name: 'Menu to other' }).waitFor()
    await page.waitForTimeout(300)

    await page.evaluate(() => {
      const panels: string[] = []
      const sample = () => {
        const panel = document.querySelector('[data-slot="viewport"]')

        if (panel && !panel.childElementCount) panels.push(getComputedStyle(panel).visibility)
        requestAnimationFrame(sample)
      }

      requestAnimationFrame(sample)
      Object.assign(window, { emptyPanels: panels })
    })
    await page.getByRole('link', { name: 'Menu to other' }).click()
    await page.waitForFunction(() => document.querySelector('#page-body')?.textContent === 'Other body')
    // The closing animation still ends, so the panel unmounts.
    await page.waitForFunction(() => !document.querySelector('[data-slot="viewport"]'))

    const panels = await page.evaluate(() => (window as unknown as { emptyPanels: string[] }).emptyPanels)

    // An empty list means the links now stay until the panel closes, and the
    // theme's `empty:invisible` can go.
    expect(panels.length).toBeGreaterThan(0)
    expect(new Set(panels)).toEqual(new Set(['hidden']))

    await page.mouse.move(10, 600)
    await page.getByRole('button', { name: 'Menu' }).hover()
    await page.getByRole('link', { name: 'Menu to other' }).waitFor()
    await page.close()
  }, 60_000)
})
