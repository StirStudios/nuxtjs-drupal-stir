/**
 * The href a rich text link gets from the Link box, '' for none, or null for
 * an address that must not be used (script and data addresses).
 *
 * A page picked from search is stored by its path, `/node/12` for
 * `entity:node/12`, so the link survives a change of the page's alias.
 */
export function richTextHref(address: { uri: string }): string | null {
  const value = address.uri.trim()

  if (value === '') return ''

  const entity = /^entity:([a-z_]+)\/(\d+)$/.exec(value)

  if (entity) return `/${entity[1]}/${entity[2]}`
  if (value.startsWith('internal:')) return value.slice('internal:'.length) || '/'
  // Allow only known safe schemes; a bare domain becomes https.
  if (/^(https?:\/\/|mailto:|tel:|#|\/|\?)/i.test(value)) return value
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null

  return `https://${value}`
}
