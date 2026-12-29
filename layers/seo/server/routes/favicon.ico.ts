import { createError, defineEventHandler, sendRedirect, setResponseHeader } from 'h3'
import { fetchSiteIconHref } from '../utils/globalSeoApi'

// Browsers and crawlers ask for /favicon.ico whatever the head links say.
// Without this route Nitro answers with a 1x1 GIF placeholder. Redirect to
// the icon Drupal names (global head links, else the homepage's metatags),
// or 404 when it sets none. A site's own public/favicon.ico is served first.
// An hour's cache lets a changed icon show up the same day.
export default defineEventHandler(async (event) => {
  const href = await fetchSiteIconHref(event)

  if (!href) {
    setResponseHeader(event, 'cache-control', 'public, max-age=300')
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  setResponseHeader(event, 'cache-control', 'public, max-age=3600')

  return sendRedirect(event, href, 302)
})
