import { describe, expect, it } from 'vitest'
import { missingLinks, toBrowserRendered } from '../../scripts/menus/browserRendered.mjs'

const page = (ssr: boolean, root: string, payload: string) =>
  `<body><div id="__nuxt" class="isolate">${root}</div><div id="teleports"></div>`
  + `<script>window.__NUXT__={}</script><script type="application/json" data-nuxt-data="nuxt-app" data-ssr="${ssr}" id="__NUXT_DATA__">${payload}</script></body>`

const empty = page(false, '', '[{"serverRendered":1},false]')

describe('the menu check\'s signed-in page', () => {
  it('empties a server-rendered page the way the server does for a signed-in visitor', () => {
    expect(toBrowserRendered(page(true, '<nav><div>Menu</div></nav>', '[{"data":1},["Menu"]]'))).toBe(empty)
  })

  it('leaves a page the browser already renders alone', () => {
    expect(toBrowserRendered(empty)).toBe(empty)
  })

  it('refuses a page it does not understand rather than passing it', () => {
    expect(() => toBrowserRendered('<body>Another site</body>')).toThrow('not a server-rendered Nuxt page')
  })

  it('names each missing link once, also when only its address changed', () => {
    const about = ['About', '/about']

    expect(missingLinks([about, about, ['Work', '/work']], [['Work', '/work']])).toEqual(['About → /about'])
    expect(missingLinks([about], [['About', '/']])).toEqual(['About → /about'])
    expect(missingLinks([about], [about])).toEqual([])
  })
})
