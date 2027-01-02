// @vitest-environment happy-dom
import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Editor, type AnyExtension } from '@tiptap/core'
import { linkAttributes, ParagraphTextLink, paragraphTextStarterKit } from '../../layers/editorial/app/composables/useParagraphTextEditor'

// StarterKit comes with Nuxt UI's editor, so it is loaded from there, as
// ESM so it shares @tiptap/core with the layer's own extensions.
const fromNuxtUi = createRequire(join(realpathSync('node_modules/@nuxt/ui'), 'index.js'))
const starterKitEsm = fromNuxtUi.resolve('@tiptap/starter-kit').replace(/index\.cjs$/, 'index.js')
const { default: StarterKit } = await import(starterKitEsm) as { default: { configure: (options: object) => AnyExtension } }

function roundTrip(html: string): string {
  const editor = new Editor({ extensions: [StarterKit.configure(paragraphTextStarterKit), ParagraphTextLink], content: html })
  const out = editor.getHTML()

  editor.destroy()
  return out
}

describe('rich text links keep their stored attributes', () => {
  it('keeps Drupal entity-link attributes, and clears them only when the target changes', () => {
    const html = '<p><a href="/about" data-entity-type="node" data-entity-uuid="u1" data-entity-substitution="canonical">about</a></p>'

    expect(roundTrip(html)).toContain('data-entity-uuid="u1"')
    expect(linkAttributes('/about', '/about')).toEqual({ href: '/about' })
    expect(linkAttributes('/contact', '/about')).toMatchObject({ 'href': '/contact', 'data-entity-uuid': null })
  })

  it('adds nothing to a plain link', () => {
    expect(roundTrip('<p>See <a href="/about">about</a>.</p>')).toBe('<p>See <a href="/about">about</a>.</p>')
  })

  it('keeps a link that already opens in a new tab as it is', () => {
    expect(roundTrip('<p><a target="_blank" rel="noopener" href="https://example.com">site</a></p>'))
      .toBe('<p><a target="_blank" rel="noopener" href="https://example.com">site</a></p>')
  })
})

describe('formatting without a toolbar button', () => {
  it.each([
    '<p><u>underlined</u> and <s>struck</s></p>',
    '<p>before</p><hr><p>after</p>',
  ])('is kept when the text is saved: %s', (html) => {
    expect(roundTrip(html)).toBe(html)
  })
})
