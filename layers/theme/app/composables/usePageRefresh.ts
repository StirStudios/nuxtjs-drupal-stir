import { pageRefreshKey, type PageRefresh } from '#stir/utils/pageRefresh'

/**
 * Fetches the page again after an edit is saved. Inside a Drupal page route
 * (or a drawer that provides its own) that route's refresh runs, which also
 * refreshes region blocks and follows a redirect when the save moved the page;
 * elsewhere every data fetch runs again.
 */
export function usePageRefresh(): PageRefresh {
  const refreshPage = inject<PageRefresh | null>(pageRefreshKey, null)

  return () => refreshPage ? refreshPage() : refreshNuxtData()
}
