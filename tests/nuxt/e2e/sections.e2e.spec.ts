import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { createPage, fetch, setup, url } from '@nuxt/test-utils/e2e'

// Page sections wake (hydrate) when they come near the screen on the first
// load; sections listed in stirTheme.sections.hydrateImmediately wake at once.
// Vue marks a hydrated element with __vueParentComponent.

type Page = Awaited<ReturnType<typeof createPage>>

const text = (id: string, height = 900) => ({
  element: 'paragraph-text',
  props: { id, uuid: id, text: `<p id="${id}" style="min-height:${height}px">${id}</p>` },
})
const media = (id: string) => ({
  element: 'paragraph-media',
  props: { id, uuid: id },
  slots: { media: [{ element: 'media-image', props: { mid: 1, type: 'image', src: '/far.png', alt: id, width: 600, height: 400 } }] },
})
const page = (title: string, section: unknown[]) => ({
  title,
  breadcrumbs: [],
  metatags: { meta: [], link: [], jsonld: [] },
  content_format: 'json',
  content: { element: 'node-page', props: { title, type: 'page', hideTitle: true }, slots: { hero: [], section } },
  page_layout: 'default',
  footer_menu: [],
  site_info: { name: 'Fixture site', slogan: '', mail: '' },
  current_user: { id: 0, name: 'Anonymous', roles: ['anonymous'], capabilities: { editorialUi: false, adminMenu: false } },
  local_tasks: [],
  messages: [],
})

const field = (name: string, type: string, extra: Record<string, unknown> = {}) => ({ '#name': name, '#title': name, '#type': type, ...extra })
const webform = {
  element: 'paragraph-webform',
  props: {
    id: 'form',
    uuid: 'form',
    webform: {
      schemaVersion: 1,
      actions: [{ '#type': 'submit', '#title': 'Submit' }],
      fields: {
        first_name: field('first_name', 'textfield'),
        email: field('email', 'email', { '#required': true }),
        phone: field('phone', 'tel'),
        guests: field('guests', 'number', { '#min': 1, '#max': 9 }),
        city: field('city', 'textfield', { '#defaultValue': 'Los Angeles' }),
        message: field('message', 'textarea'),
      },
      webformConfirmation: 'Thank you',
      webformConfirmationType: 'message',
      webformId: 'contact',
      webformRedirect: null,
      webformSubmissions: null,
      webformTitle: 'Contact',
    },
  },
}

const sectionsPage = page('Sections', [text('first', 300), text('middle', 2400), media('far-immediate'), text('far')])
const pages: Record<string, unknown> = {
  '/start': page('Start', [text('start', 200)]),
  '/sections': sectionsPage,
  '/form': page('Form', [webform]),
}

let sessionReads = 0

const drupalFixtureServer = createServer((request, response) => {
  const path = new URL(request.url || '/', 'http://127.0.0.1').pathname
  const pagePath = path.replace(/^\/ce-api/, '') || '/'
  const json = (status: number, body: unknown) => {
    response.writeHead(status, { 'content-type': 'application/json' })
    response.end(JSON.stringify(body))
  }

  if (path === '/api/app-context') return json(200, { blocks: {}, footer_menu: [], site_info: { name: 'Fixture site', mail: '', slogan: '' } })
  if (path.includes('/api/menu_items/')) return json(200, [])
  // Drupal reports why a visitor was signed out only once.
  if (path === '/api/auth/session') {
    sessionReads += 1
    return json(200, { authenticated: false, ...(sessionReads === 1 && { signed_out_reason: 'session_limit' }) })
  }
  if (path.startsWith('/api/')) return json(200, {})
  // Images: a tiny PNG for every fixture source.
  if (path.endsWith('.png')) {
    response.writeHead(200, { 'content-type': 'image/png' })
    response.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64'))
    return
  }

  const payload = pages[pagePath]

  json(payload ? 200 : 404, payload ?? { message: 'Not found' })
})

await new Promise<void>((resolve, reject) => {
  drupalFixtureServer.once('error', reject)
  drupalFixtureServer.listen(0, '127.0.0.1', resolve)
})

const address = drupalFixtureServer.address()

if (!address || typeof address === 'string') throw new Error('Unable to start the Drupal fixture server.')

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

const browserIt = browserEnabled ? it : it.skip

describe('page sections', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('../../fixtures/navigation-consumer', import.meta.url)),
    setupTimeout: 300_000,
    browser: browserEnabled,
    env: {
      DRUPAL_API_KEY: 'fixture-api-key',
      DRUPAL_URL: drupalFixtureUrl,
      NUXT_SITE_URL: 'http://127.0.0.1',
      NUXT_INDEXABLE: 'false',
      // Cloudflare's always-pass test key; needs network access.
      NUXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    },
    nuxtConfig: {
      appConfig: { stirTheme: { sections: { hydrateImmediately: ['paragraph-media'] } } },
      sourcemap: { client: false, server: false },
      vite: { build: { sourcemap: false } },
    },
  })

  it('gives the page the answer Drupal reports once, from a single request', async () => {
    sessionReads = 0
    const response = await fetch('/session-note', { headers: { cookie: `SESS${'a'.repeat(32)}=dropped` } })

    expect(await response.text()).toContain('<p id="session-note">session_limit</p>')
    expect(sessionReads).toBe(1)
  })

  // A section is awake once Vue has created its body (DrupalSectionBody)
  // around the element; production builds carry no per-element markers.
  const awake = (target: Page, selector: string) => target.evaluate((sel) => {
    type Vnode = { el?: Node | null, component?: Instance, children?: unknown, suspense?: { activeBranch?: Vnode } }
    type Instance = { type: { name?: string }, subTree: Vnode }
    const element = document.querySelector(sel)
    // Production builds keep only the root vnode on the mount element.
    const root = (document.querySelector('#__nuxt') as unknown as { _vnode?: Vnode })._vnode
    const visit = (vnode: Vnode | undefined, inBody: boolean): boolean => {
      if (!vnode) return false
      if (vnode.component) return visit(vnode.component.subTree, inBody || vnode.component.type.name === 'DrupalSectionBody')
      if (vnode.suspense) return visit(vnode.suspense.activeBranch, inBody)
      if (inBody && vnode.el instanceof Element && element && vnode.el.contains(element)) return true

      return Array.isArray(vnode.children) && vnode.children.some(child => visit(child as Vnode, inBody))
    }

    return visit(root, false)
  }, selector)

  browserIt('wakes on-screen sections at load and the rest as they come near', async () => {
    const target = await createPage('/sections')

    await target.waitForFunction(() => Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__))
    await target.waitForTimeout(500)
    expect(await awake(target, '#first')).toBe(true)
    expect(await awake(target, '#far')).toBe(false)
    expect(await awake(target, 'img[alt="far-immediate"]')).toBe(true)

    await target.locator('#far').scrollIntoViewIfNeeded()
    await target.waitForTimeout(800)
    expect(await awake(target, '#far')).toBe(true)
    await target.close()
  })

  browserIt('draws every section at once after a navigation in the browser', async () => {
    const target = await createPage('/start')

    await target.waitForFunction(() => Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__))
    await target.evaluate(() => (document.querySelector('#__nuxt') as unknown as { __vue_app__: { config: { globalProperties: { $router: { push: (path: string) => Promise<void> } } } } })
      .__vue_app__.config.globalProperties.$router.push('/sections'))
    await target.waitForSelector('#far')
    expect(await awake(target, '#far')).toBe(true)
    await target.close()
  })

  browserIt('keeps what a visitor types before the form wakes', async () => {
    const target = await createPage()
    const errors: string[] = []
    let release = () => {}
    const typed = new Promise<void>((resolve) => {
      release = resolve
    })

    target.on('pageerror', error => errors.push(error.message))
    // A slow phone: the form is on screen before its scripts arrive.
    await target.route('**/_nuxt/**/*.js', async (route) => {
      await typed
      await route.continue()
    })
    await target.goto(url('/form'), { waitUntil: 'commit' })
    const value = (name: string) => target.getByLabel(name).first().inputValue()

    await target.getByLabel('first_name').fill('Ada')
    await target.getByLabel('email').fill('ada@example.com')
    await target.getByLabel('phone').fill('3105550100')
    await target.getByLabel('guests').fill('4')
    await target.getByLabel('message').fill('Hello there')
    release()

    // Submit unlocks once the form is awake and its validation has loaded.
    await target.waitForFunction(() => document.querySelector<HTMLButtonElement>('form button[type="submit"]')?.disabled === false)
    await target.waitForTimeout(500)
    expect(await value('first_name')).toBe('Ada')
    expect(await value('email')).toBe('ada@example.com')
    expect((await value('phone')).replace(/\D/g, '')).toBe('3105550100')
    expect(await value('guests')).toBe('4')
    expect(await value('city')).toBe('Los Angeles')
    expect(await value('message')).toBe('Hello there')

    // The form itself holds the values, not only the inputs.
    // The cursor stays put too: typing carries on in the focused field.
    await target.keyboard.type(' again')
    expect(await value('message')).toBe('Hello there again')
    expect(await value('email')).toBe('ada@example.com')
    const submitted = target.waitForRequest('**/api/webform/submit')

    await target.route('**/api/webform/submit', route => route.fulfill({ json: {} }))
    await target.locator('form button[type="submit"]').click()
    expect((await submitted).postDataJSON()).toMatchObject({ first_name: 'Ada', email: 'ada@example.com', guests: 4, city: 'Los Angeles', message: 'Hello there again', turnstile_response: expect.stringMatching(/.+/) })
    expect(errors).toEqual([])
    await target.close()
  }, 60_000)
})
