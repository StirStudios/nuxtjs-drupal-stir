import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'

import { checkMenus } from '../menus/check.mjs'

const menuLink = (title, relative) => ({ key: relative, title, relative, enabled: true, options: {} })

const drupal = {
  '/ce-api': {
    title: 'Home',
    breadcrumbs: [],
    metatags: { meta: [], link: [], jsonld: [] },
    content_format: 'json',
    content: { element: 'node-page', props: { title: 'Home', type: 'page' }, slots: { hero: [], section: [] } },
    page_layout: 'default',
    footer_menu: [],
    site_info: { name: 'Packed site', slogan: '', mail: '' },
    current_user: { id: 0, name: 'Anonymous', roles: ['anonymous'], capabilities: { editorialUi: false, adminMenu: false } },
    local_tasks: [],
    messages: [],
  },
  '/api/menu_items/main': [menuLink('About', '/about'), menuLink('Contact', '/contact')],
  '/api/app-context': { blocks: {}, footer_menu: [], site_info: { name: 'Packed site', mail: '', slogan: '' } },
}

const listen = async (server) => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return `http://127.0.0.1:${server.address().port}`
}

async function freePort() {
  const probe = createServer()
  const { port } = new URL(await listen(probe))

  probe.close()
  await once(probe, 'close')
  return port
}

/**
 * Makes the consumer build what client sites run: a page with a header, and in
 * the browser the newest installed ofetch. Nuxt asks for ofetch 1 and its Nitro
 * server for 2; sites hoist every package, and their servers' long-lived
 * node_modules leave 2 at the root, where Nuxt's browser code finds it. A clean
 * install leaves 1, so without this a bug only ofetch 2 shows stays hidden.
 */
export async function prepareLiveLikeConsumer(consumerDir) {
  const packages = await readdir(join(consumerDir, 'node_modules/.pnpm'))
  const newest = packages.filter(name => name.startsWith('ofetch@')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)

  if (!newest) throw new Error('The packed consumer has no ofetch.')

  const root = join(consumerDir, 'node_modules/ofetch')

  await rm(root, { force: true, recursive: true })
  await symlink(join('.pnpm', newest, 'node_modules/ofetch'), root)
  await writeFile(
    join(consumerDir, 'app/app.vue'),
    '<template>\n  <NuxtLayout>\n    <NuxtPage />\n  </NuxtLayout>\n</template>\n',
  )
}

/** Opens the built consumer signed in and signed out. */
export async function assertPackedMenus(consumerDir) {
  const drupalServer = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://drupal')
    // The menu's address carries the API prefix or language a site configures.
    const path = pathname.replace(/^.*(?=\/api\/menu_items\/)/, '').replace(/\/$/, '')

    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify(drupal[path] ?? (path.startsWith('/api/menu_items/') ? [] : {})))
  })
  const drupalUrl = await listen(drupalServer)
  const port = await freePort()
  const site = `http://127.0.0.1:${port}`
  const nuxt = spawn(process.execPath, [join(consumerDir, '.output/server/index.mjs')], {
    cwd: consumerDir,
    env: {
      ...process.env,
      DRUPAL_API_KEY: 'fixture-api-key',
      DRUPAL_URL: drupalUrl,
      NUXT_API_KEY: 'fixture-api-key',
      NUXT_PUBLIC_DRUPAL_CE_DRUPAL_BASE_URL: drupalUrl,
      NUXT_SITE_URL: site,
      HOST: '127.0.0.1',
      PORT: port,
    },
    stdio: 'inherit',
  })

  try {
    for (let attempt = 0; ; attempt++) {
      if (await fetch(site).then(() => true, () => false)) break
      if (attempt === 60 || nuxt.exitCode !== null) throw new Error('The packed consumer did not start.')
      await new Promise(resolve => setTimeout(resolve, 500))
    }

    const problems = await checkMenus(site, { log: console.log })

    if (problems.length) throw new Error(`Packed consumer menus:\n${problems.join('\n')}`)
  } finally {
    nuxt.kill()
    drupalServer.close()
  }
}
