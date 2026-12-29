import { createError, defineEventHandler, sendRedirect, setResponseHeader } from 'h3'
import { fetchGlobalSeo, globalSeoIconHref } from '../utils/globalSeoApi'

// Browsers and crawlers ask for /favicon.ico whatever the head links say.
// Without this route Nitro answers with a 1x1 GIF placeholder. Drupal's
// global head links name the icon, so redirect there, or 404 when Drupal
// sets none. An hour's cache lets a changed icon show up the same day.
export default defineEventHandler(async (event) => {
  const href = globalSeoIconHref((await fetchGlobalSeo(event)).link)

  if (!href) {
    setResponseHeader(event, 'cache-control', 'public, max-age=300')
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  setResponseHeader(event, 'cache-control', 'public, max-age=3600')

  return sendRedirect(event, href, 302)
})
