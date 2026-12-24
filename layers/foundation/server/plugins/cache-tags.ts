import type { H3Event } from 'h3'
import { getResponseHeader } from 'h3'
import {
  applyStirCacheTagsHeader,
  applyStirSharedMaxAge,
  recordStirCacheTags,
  stirSiteCacheTag,
} from '../utils/stirCacheTags'
import { getStirDrupalApiConfig } from '../utils/stirDrupalApi'

/**
 * Records an internal response on the request that asked for it, so the cache
 * tags and Varnish lifetime of everything a page renders from (menus, app
 * context, views, listings) reach the page.
 *
 * Nitro hands an internal request its caller's `event.context`, whichever
 * fetch sent it: `event.$fetch`, or Nuxt's `useRequestFetch`, which has not
 * used `event.$fetch` since Nuxt 4.7. A plain `$fetch` names no caller.
 *
 * `__unenv__` is private to Nitro 2 and Nuxt offers no public equivalent; the
 * navigation e2e fails if it stops working.
 */
const recordOnCaller = (event: H3Event): void => {
  const { __unenv__: context } = event.node.req as { __unenv__?: H3Event['context'] }

  if (!context) return

  recordStirCacheTags({ context } as H3Event, {
    get: name => getResponseHeader(event, name)?.toString() ?? null,
  })
}

const resolveSiteCacheTag = (): string | undefined => {
  try {
    return stirSiteCacheTag(getStirDrupalApiConfig().baseUrl)
  } catch {
    // No Drupal configured: nothing to tell sites apart by.
    return undefined
  }
}

export default defineNitroPlugin((nitroApp) => {
  const siteTag = resolveSiteCacheTag()

  nitroApp.hooks.hook('beforeResponse', (event) => {
    // A streamed response (/_ipx images, proxied files, the Plausible proxy)
    // has sent its headers already; changing them only throws
    // ERR_HTTP_HEADERS_SENT into the error log.
    if (event.node.res.headersSent) return
    applyStirSharedMaxAge(event)
    applyStirCacheTagsHeader(event, siteTag)
    recordOnCaller(event)
  })
})
