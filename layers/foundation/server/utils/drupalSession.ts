import type { H3Event } from 'h3'
import { getStirForwardedCookie, stirDrupalApiRequest } from './stirDrupalApi'

/**
 * Whether Drupal says this visitor is signed in, asked once per request and
 * only when they carry a Drupal session cookie. A cookie proves nothing by
 * itself: it can be expired, forged, or belong to another site on a parent
 * domain. `undefined` means Drupal gave no clear answer.
 */
export function isStirDrupalSignedIn(event: H3Event): Promise<boolean | undefined> {
  event.context.stirDrupalSignedIn ??= askDrupal(event)

  return event.context.stirDrupalSignedIn
}

async function askDrupal(event: H3Event): Promise<boolean | undefined> {
  if (!getStirForwardedCookie(event)) return false

  try {
    // Drupal expires its own dead cookie in this answer, so pass that on.
    const session = await stirDrupalApiRequest<{ authenticated?: unknown } | undefined>(
      event,
      '/api/auth/session',
      { method: 'GET', forwardClientIp: true, forwardCookies: true, forwardSetCookies: true },
    )

    return typeof session?.authenticated === 'boolean' ? session.authenticated : undefined
  } catch {
    return undefined
  }
}
