import { runInThisContext } from 'node:vm'
import { beforeAll, expect, it, vi } from 'vitest'

let renderHtml: (html: { head: string[] }) => void

beforeAll(async () => {
  vi.stubGlobal('defineNitroPlugin', (plugin: unknown) => plugin)
  const { default: plugin } = await import('../../layers/foundation/server/plugins/script-preloads')

  ;(plugin as unknown as (nitroApp: unknown) => void)({
    hooks: { hook: (_name: string, handler: typeof renderHtml) => { renderHtml = handler } },
  })
})

const css = '<link rel="stylesheet" href="/_nuxt/entry.css" crossorigin>'
const entry = '<script type="module" src="/_nuxt/entry.js" crossorigin></script>'

it('holds the page\'s script preloads back until after the stylesheet, at low priority', () => {
  const html = { head: [`${css}<link rel="modulepreload" as="script" crossorigin href="/_nuxt/a.js"><link rel="modulepreload" as="script" crossorigin href="/_nuxt/b.js">${entry}`] }

  renderHtml(html)

  expect(html.head[0]).toBe(`${css}${entry}`)
  expect(html.head[1]).toContain('<template id="stir-script-preloads"><link fetchpriority="low" rel="modulepreload" as="script" crossorigin href="/_nuxt/a.js"><link fetchpriority="low" rel="modulepreload" as="script" crossorigin href="/_nuxt/b.js"></template><script>')
})

it('requests the preloads once, when the browser reports the first paint', () => {
  const html = { head: [`${css}<link rel="modulepreload" as="script" crossorigin href="/_nuxt/a.js">${entry}`] }
  const append = vi.fn()
  const disconnect = vi.fn()
  const observe = vi.fn()
  let painted = (_list: unknown, _observer: unknown) => {}

  vi.stubGlobal('document', { head: { append }, getElementById: (id: string) => ({ content: id }) })
  vi.stubGlobal('PerformanceObserver', class {
    disconnect = disconnect
    observe = observe
    constructor(callback: typeof painted) { painted = callback }
  })

  renderHtml(html)
  runInThisContext(html.head[1]!.match(/<script>(.*)<\/script>/)![1]!)

  expect(observe).toHaveBeenCalledWith({ type: 'paint', buffered: true })
  expect(append).not.toHaveBeenCalled()

  painted(undefined, { disconnect })

  expect(disconnect).toHaveBeenCalledOnce()
  expect(append).toHaveBeenCalledExactlyOnceWith('stir-script-preloads')
})

it('adds nothing to a document without script preloads', () => {
  const html = { head: [`${css}${entry}`] }

  renderHtml(html)

  expect(html.head).toEqual([`${css}${entry}`])
})
