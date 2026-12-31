// @vitest-environment happy-dom
import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { paragraphTextStarterKit } from '../../layers/editorial/app/composables/useParagraphTextEditor'

// StarterKit comes with Nuxt UI's editor, so it is loaded the way it loads it.
const fromNuxtUi = createRequire(join(realpathSync('node_modules/@nuxt/ui'), 'index.js'))
const { default: StarterKit } = await import(fromNuxtUi.resolve('@tiptap/starter-kit')) as { default: { configure: (options: object) => import('@tiptap/core').AnyExtension } }
const fromStarterKit = createRequire(fromNuxtUi.resolve('@tiptap/starter-kit'))
const { Editor } = await import(fromStarterKit.resolve('@tiptap/core')) as typeof import('@tiptap/core')

function roundTrip(html: string): string {
  const editor = new Editor({ extensions: [StarterKit.configure(paragraphTextStarterKit)], content: html })
  const out = editor.getHTML()

  editor.destroy()
  return out
}

describe('rich text links keep their stored attributes', () => {
  it('adds nothing to a plain link', () => {
    expect(roundTrip('<p>See <a href="/about">about</a>.</p>')).toBe('<p>See <a href="/about">about</a>.</p>')
  })

  it('keeps a link that already opens in a new tab as it is', () => {
    expect(roundTrip('<p><a target="_blank" rel="noopener" href="https://example.com">site</a></p>'))
      .toBe('<p><a target="_blank" rel="noopener" href="https://example.com">site</a></p>')
  })
})
