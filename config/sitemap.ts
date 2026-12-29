const sitemapExcludedRoutes = [
  '/account/**',
  '/auth/**',
  '/login',
]

export function buildSitemapModuleOptions(drupalUrl: string) {
  return {
    // Keep Drupal dynamic while validating its payload at the Nuxt boundary.
    sources: drupalUrl ? ['/api/sitemap'] : [],
    excludeAppSources: ['nuxt:route-rules'],
    exclude: sitemapExcludedRoutes,
    runtimeCacheStorage: { driver: 'memory' },
    cacheMaxAgeSeconds: 0,
    // Newer @nuxtjs/sitemap versions ship the styled browser view off; keep it on.
    xsl: '/__sitemap__/style.xsl',
    xslColumns: [
      { label: 'URL', width: '50%' },
      {
        label: 'Last Modified',
        select: 'sitemap:lastmod',
        width: '25%',
      },
      {
        label: 'Priority',
        select: 'sitemap:priority',
        width: '12.5%',
      },
      {
        label: 'Change Frequency',
        select: 'sitemap:changefreq',
        width: '12.5%',
      },
    ],
  }
}
