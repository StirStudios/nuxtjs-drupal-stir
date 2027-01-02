// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { normalizeEditorHtmlForSave } from '../../layers/editorial/app/utils/normalizeEditorHtmlForSave'

const marked = '<div data-type="horizontalRule"><hr></div>'

describe('dividers in saved editor text', () => {
  it.each([
    ['once wrapped', `<p>a</p>${marked}<p>b</p>`, '<p>a</p><hr><p>b</p>'],
    ['wrapped by earlier saves', `<p>a</p><div><div>${marked}</div></div><p>b</p>`, '<p>a</p><hr><p>b</p>'],
    ['in a styled container', `<div class="box">${marked}</div>`, '<div class="box"><hr></div>'],
    ['next to other content', `<div><p>a</p>${marked}</div>`, '<div><p>a</p><hr></div>'],
  ])('saves a plain divider: %s', (_, html, saved) => {
    expect(normalizeEditorHtmlForSave(html)).toBe(saved)
  })

  it('leaves text without an editor divider alone', () => {
    const html = '<div><hr></div><p>a</p>'

    expect(normalizeEditorHtmlForSave(html)).toBe(html)
  })
})
