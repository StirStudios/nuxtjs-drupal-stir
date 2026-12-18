import type { H3Event } from 'h3'
import { getStirForwardedCookie, stirDrupalApiRequest } from './stirDrupalApi'

type DrupalSession = { authenticated?: unknown } & Record<string, unknown>

/**
 * Drupal's answer to this page load's sign-in check, when there was one.
 * Drupal may report a field only once, such as why the visitor was signed
 * out, so a later read in the same page load reuses the answer rather than
 * asking again. Nitro hands a page's context to the requests it makes to
 * itself while rendering.
 */
export function getStirDrupalSession(event: H3Event): Promise<DrupalSession | undefined> | undefined {
  const page = (event.node.req as { __unenv__?: H3Event['context'] }).__unenv__

  return page?.stirDrupalSession ?? event.context?.stirDrupalSession
}

/**
 * Whether Drupal says this visitor is signed in, asked once per page load and
 * only when they carry a Drupal session cookie. A cookie proves nothing by
 * itself: it can be expired, forged, or belong to another site on a parent
 * domain. `undefined` means Drupal gave no clear answer.
 */
export async function isStirDrupalSignedIn(event: H3Event): Promise<boolean | undefined> {
  if (!getStirForwardedCookie(event)) return false

  try {
    // Drupal expires its own dead cookie in this answer, so pass that on.
    const session = await (getStirDrupalSession(event)
      ?? (event.context.stirDrupalSession = stirDrupalApiRequest<DrupalSession | undefined>(
        event,
        '/api/auth/session',
        { method: 'GET', forwardClientIp: true, forwardCookies: true, forwardSetCookies: true },
      )))

    return typeof session?.authenticated === 'boolean' ? session.authenticated : undefined
  } catch {
    return undefined
  }
}
