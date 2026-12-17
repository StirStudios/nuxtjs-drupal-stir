import { deleteCookie, getRequestURL, parseCookies, type H3Event } from 'h3'
import {
  getStirDrupalSessionCookieNames,
  isStirDrupalSessionCookieName,
} from '../../../foundation/server/utils/stirDrupalApi'

// Drupal names the HTTP and HTTPS cookies of one site SESS… and SSESS….
const siteKey = (name: string): string => name.replace(/^S?SESS/, '')

/**
 * Deletes Drupal session cookies that are not this site's, such as one left by
 * an earlier domain. Drupal clears its own expired cookie but never these, and
 * any session cookie turns server rendering off.
 */
export function clearStaleDrupalSessionCookies(
  event: H3Event,
  currentName: unknown,
): void {
  if (typeof currentName !== 'string' || !isStirDrupalSessionCookieName(currentName)) return

  const configuredNames = getStirDrupalSessionCookieNames()
  const staleNames = Object.keys(parseCookies(event)).filter(name =>
    isStirDrupalSessionCookieName(name)
    && !configuredNames.includes(name)
    && siteKey(name) !== siteKey(currentName),
  )

  if (staleNames.length === 0) return

  // A request does not say which domain a cookie was set for, so cover the
  // host alone, the host and each parent domain.
  const labels = getRequestURL(event).hostname.split('.')
  const domains = labels.slice(0, -1).map((_, index) => labels.slice(index).join('.'))

  for (const name of staleNames) {
    for (const domain of [undefined, ...domains]) {
      deleteCookie(event, name, { domain, path: '/', secure: name.startsWith('SSESS') })
    }
  }
}
