import { createError, defineEventHandler, sendRedirect, setResponseHeader } from 'h3'
import { captureStirDrupalApiError } from '../../../foundation/server/utils/stirDrupalApi'
import { fetchSiteIconHref } from '../utils/globalSeoApi'

// Browsers and crawlers ask for /favicon.ico whatever the head links say.
// Without this route Nitro answers with a 1x1 GIF placeholder. Redirect to
// the icon in the homepage's Metatag links, or 404 when Drupal sets none.
// A site's own public/favicon.ico is served first. An hour's cache lets a
// changed icon show up the same day; a CMS failure is not cached.
export default defineEventHandler(async (event) => {
  const href = await fetchSiteIconHref(event).catch((error: unknown) => {
    captureStirDrupalApiError(event, error)
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Service Unavailable' })
  })

  if (!href) {
    setResponseHeader(event, 'cache-control', 'public, max-age=300')
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  setResponseHeader(event, 'cache-control', 'public, max-age=3600')

  return sendRedirect(event, href, 302)
})
