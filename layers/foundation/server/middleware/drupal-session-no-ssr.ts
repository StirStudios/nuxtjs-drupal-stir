import { defineEventHandler, getRequestURL } from 'h3'
import { isStirDrupalSignedIn } from '../utils/drupalSession'
import { getStirForwardedCookie, markStirPrivateResponse } from '../utils/stirDrupalApi'

// Cookie-authenticated HTML must never enter a shared response cache.
const SKIP_PATH = /^(?:\/__(?:\/|$)|\/_ipx(?:\/|$)|\/_nuxt(?:\/|$)|\/api(?:\/|$)|\/favicon)|\.(?:avif|css|gif|ico|jpe?g|js|json|map|png|svg|txt|webmanifest|webp|woff2?)$/i

export default defineEventHandler(async (event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return

  if (SKIP_PATH.test(getRequestURL(event).pathname)) return

  if (!getStirForwardedCookie(event)) return

  markStirPrivateResponse(event)

  // Only a clear "signed out" renders on the server; no answer does not.
  if (await isStirDrupalSignedIn(event) === false) return

  event.context.nuxt ||= {}
  event.context.nuxt.noSSR = true
})
