/**
 * Turns a server-rendered page into the empty one a signed-in visitor gets, so
 * the browser fetches the menus and renders everything itself. A made-up
 * session cookie cannot do this: Drupal calls it signed out, and the server
 * renders the page as usual.
 */
export function toBrowserRendered(html) {
  if (/data-ssr="false"/.test(html)) return html

  const root = /(<div id="__nuxt"[^>]*>)[\s\S]*(<\/div><div id="teleports">)/
  const payload = /(<script\b[^>]*)data-ssr="true"([^>]*id="__NUXT_DATA__"[^>]*>)[\s\S]*?(<\/script>)/

  if (!root.test(html) || !payload.test(html)) {
    throw new Error('This is not a server-rendered Nuxt page the menu check understands.')
  }

  // The payload goes first: page content could otherwise look like the root.
  return html
    .replace(payload, (_, start, end, close) => `${start}data-ssr="false"${end}[{"serverRendered":1},false]${close}`)
    .replace(root, (_, open, close) => `${open}${close}`)
}

/** Links of `expected` that `actual` lacks. Both are `[label, href]` lists. */
export function missingLinks(expected, actual) {
  const found = new Set(actual.map(link => link.join(' → ')))

  return [...new Set(expected.map(link => link.join(' → ')))].filter(link => !found.has(link))
}
