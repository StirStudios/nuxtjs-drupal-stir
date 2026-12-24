#!/usr/bin/env node
// Opens a running site as a visitor and as a signed-in browser, which loads its
// menus itself, and fails when the signed-in one lacks a menu link or asks for
// an API address that is not there. Read-only: it needs no account and sends
// nothing but page loads, so it can run against a live site.
//
//   stir-menus https://www.example.com [/path …] [--member=/dashboard]
//
// --member opens a page only members see, with a made-up session that exists
// only in this browser.
import { realpathSync } from 'node:fs'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { missingLinks, toBrowserRendered } from './browserRendered.mjs'

const LOAD_TIMEOUT_MS = 30_000
const MENU_TIMEOUT_MS = 10_000

// Navigation outside the page's own content, with or without its server HTML.
const menuLinks = page => page.$$eval('nav a[href]', links => links
  .filter(link => !link.closest('main') && !link.getAttribute('href').startsWith('#'))
  .map(link => [link.textContent.trim().replace(/\s+/g, ' '), new URL(link.href).pathname]))

async function openPage(browser, origin, path, { browserRendered = false, member = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const failures = []
  const menus = []
  let unreadable

  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())

    // No analytics, form posts or third parties.
    if (url.origin !== origin || request.method() !== 'GET') return route.abort()
    if (member && url.pathname === '/api/auth/session') {
      return route.fulfill({ json: { authenticated: true, user: { id: 0, name: 'Menu check', roles: ['authenticated'] } } })
    }
    if (browserRendered && request.isNavigationRequest()) {
      const response = await route.fetch()

      const html = await response.text()

      try {
        return await route.fulfill({ response, body: toBrowserRendered(html) })
      } catch (error) {
        unreadable = error
        return route.abort()
      }
    }

    return route.continue()
  })
  page.on('response', (response) => {
    const { origin: from, pathname } = new URL(response.url())

    if (from !== origin || !pathname.startsWith('/api/')) return
    if (response.status() === 404 || response.status() >= 500) failures.push(`${response.status()} ${pathname}`)
    else if (pathname.startsWith('/api/menu/')) menus.push(pathname)
  })

  const response = await page.goto(new URL(path, origin).href, { waitUntil: 'load', timeout: LOAD_TIMEOUT_MS })
    .catch((error) => { throw unreadable ?? error })

  if (!response?.ok()) throw new Error(`${path} answered ${response?.status()}.`)

  return { close: () => context.close(), failures, menus, page }
}

async function until(done, timeout) {
  const end = Date.now() + timeout

  while (!await done() && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 250))
}

/** Problems with the site's menus, one line each. Empty when all is well. */
export async function checkMenus(site, { paths = ['/'], members = [], log = () => {} } = {}) {
  const { chromium } = await import('@playwright/test')
  const { origin } = new URL(site)
  const browser = await chromium.launch()
  const problems = []

  try {
    for (const path of paths) {
      const visitor = await openPage(browser, origin, path)
      const expected = await menuLinks(visitor.page)
      await visitor.close()

      const signedIn = await openPage(browser, origin, path, { browserRendered: true })
      let missing = []
      await until(async () => {
        missing = missingLinks(expected, await menuLinks(signedIn.page))
        return !missing.length && signedIn.menus.length > 0
      }, MENU_TIMEOUT_MS)
      await signedIn.close()

      if (!signedIn.menus.length) problems.push(`${path}: the signed-in browser got no menu`)
      problems.push(...missing.map(link => `${path}: signed in, the menu lacks ${link}`))
      problems.push(...signedIn.failures.map(failure => `${path}: signed in, ${failure}`))
      log(`${path}: ${expected.length} menu links for a visitor, ${missing.length} missing signed in`)
    }

    for (const path of members) {
      const member = await openPage(browser, origin, path, { member: true, browserRendered: true })
      let links = []
      await until(async () => (links = await menuLinks(member.page)).length > 0, MENU_TIMEOUT_MS)
      const landed = new URL(member.page.url()).pathname
      await member.close()

      if (landed !== path) problems.push(`${path}: a member was sent to ${landed}`)
      if (!links.length) problems.push(`${path}: a member sees no menu links`)
      problems.push(...member.failures.map(failure => `${path}: as a member, ${failure}`))
      log(`${path}: ${links.length} menu links for a member`)
    }
  } finally {
    await browser.close()
  }

  return [...new Set(problems)]
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const [site, ...paths] = args.filter(arg => !arg.startsWith('--'))
  const members = args.filter(arg => arg.startsWith('--member=')).map(arg => arg.slice('--member='.length))

  if (!site) {
    console.error('Usage: stir-menus <site address> [/path …] [--member=/path]')
    process.exit(2)
  }

  try {
    const problems = await checkMenus(site, { paths: paths.length ? paths : ['/'], members, log: console.log })

    problems.forEach(problem => console.error(`✗ ${problem}`))
    if (!problems.length) console.log(`✓ ${new URL(site).host}: menus work signed in and signed out`)
    process.exitCode = problems.length ? 1 : 0
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
