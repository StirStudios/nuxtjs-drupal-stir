import { forgetPrefetchedPage, rememberPrefetchedPage, withoutLegacyDrupalViewPage } from '../utils/pageRequest'

// On client navigation, and on a browser-rendered first load (signed in),
// fetch the Drupal page here so its layout is on the route before it renders:
// app.vue's NuxtLayout persists, and a layout set after the page has started
// rendering remounts it mid-load or lands on whichever route is current by
// then. The page's fetchPage() reuses this payload (pageFetchOptions), so
// Drupal is asked once. It fetches with $fetch, so no Drupal client code joins
// the initial bundle. The server side is drupalPageLayout.server.ts.
export default defineNuxtPlugin({
  // Named so a site can map the layout after it with dependsOn.
  name: 'stir:drupal-page-layout',
  setup(nuxtApp) {
    addRouteMiddleware('drupal-page-layout', async (to, from) => {
      forgetPrefetchedPage(nuxtApp)

      // A server-rendered page already carries its layout into hydration.
      if (!takesDrupalPageLayout(to) || (nuxtApp.isHydrating && nuxtApp.payload.serverRendered)) return

      const { path } = useResolvedPageRequest(to)

      // Only the query or hash changed (a View's pager, filter or sort): the
      // page stays on screen, keyed by its path, and never reads a payload
      // fetched here. Keep its layout and leave Drupal alone.
      if (
        from.meta.layout
        && takesDrupalPageLayout(from)
        && useResolvedPageRequest(from).path.value === path.value
      ) {
        to.meta.layout = from.meta.layout
        return
      }

      // The router loads the page's chunk only after middleware; load it while
      // Drupal answers instead.
      preloadRouteComponents(to)

      let page: { page_layout?: unknown } | undefined

      try {
        page = await $fetch<{ page_layout?: unknown }>(path.value, {
          baseURL: '/api/drupal-ce',
          query: withoutLegacyDrupalViewPage(to.query),
          credentials: 'include',
        })
      } catch {
        // Drupal/PageRoute.vue fetches the page again and reports the error.
        return
      }

      rememberPrefetchedPage(nuxtApp, to.fullPath, page)
      to.meta.layout = resolveDrupalPageLayout(page?.page_layout) as typeof to.meta.layout
    }, { global: true })
  },
})
