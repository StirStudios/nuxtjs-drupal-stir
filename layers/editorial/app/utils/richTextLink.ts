/**
 * The href a rich text link gets from the Link box, '' for none, or null for
 * an address that must not be used (script and data addresses).
 *
 * A page picked from search is stored by its path (its alias, or /node/ID
 * without one), as Stir Tools' search returns it; `entity:` URIs are for
 * link fields and mean nothing in rich text. Text formats do not strip
 * script addresses, so only http(s), mailto, tel, root-relative paths and
 * #anchors are allowed.
 */
export function richTextHref(address: { uri: string, page?: { path?: string } }): string | null {
  if (address.page?.path) return address.page.path

  const value = address.uri.trim()

  if (value === '') return ''
  if (/^(https?:\/\/|mailto:|tel:|#|\/)/i.test(value)) return value
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null

  return `https://${value}`
}
