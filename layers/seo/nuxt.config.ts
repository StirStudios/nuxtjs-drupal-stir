import { normalizeEnvironmentUrl } from '../../config/runtime'
import { buildSitemapModuleOptions } from '../../config/sitemap'

const drupalUrl = normalizeEnvironmentUrl(process.env.DRUPAL_URL)

export default defineNuxtConfig({
  // Foundation registers Robots, which enforces the site's indexability.
  extends: ['../foundation'],

  // Robots resolves these into its noindex header and meta on every build.
  routeRules: {
    '/account/**': { robots: false },
    '/auth/**': { robots: false },
    '/login': { robots: false },
  },

  // Sites turn the generated /llms.txt off with `runtimeConfig: { llmsTxt: false }`,
  // and the trailing-slash 301 off with `trailingSlashRedirect: false`.
  runtimeConfig: {
    llmsTxt: true,
    trailingSlashRedirect: true,
  },

  modules: [
    [
      '@nuxtjs/sitemap',
      buildSitemapModuleOptions(drupalUrl),
    ],
  ],
})
