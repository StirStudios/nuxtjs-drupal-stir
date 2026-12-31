import { describe, expect, it } from 'vitest'
import { createEditorUpstreamError, parseOptionalRevisionId } from '../../layers/editorial/server/utils/editorUpstreamError'

describe('editor upstream errors', () => {
  it('passes Drupal\'s words for a stale save to the editor', () => {
    const message = 'This content has changed since you opened it. Reload the page and try again.'

    expect(createEditorUpstreamError({ statusCode: 409, data: { message } }, 'Save failed.'))
      .toMatchObject({ statusCode: 409, statusMessage: message })
  })

  it('uses the conflict wording when Drupal gives none, and hides server failures', () => {
    expect(createEditorUpstreamError({ statusCode: 409 }, 'Save failed.', 'Changed.')).toMatchObject({ statusCode: 409, statusMessage: 'Changed.' })
    expect(createEditorUpstreamError({ statusCode: 500, data: { message: 'SQL' } }, 'Save failed.')).toMatchObject({ statusCode: 502, statusMessage: 'Save failed.' })
  })
})

describe('a save\'s revision id', () => {
  it('is optional, may be null, and is otherwise a positive integer', () => {
    expect(parseOptionalRevisionId(undefined)).toEqual({})
    expect(parseOptionalRevisionId(null)).toEqual({ revisionId: null })
    expect(parseOptionalRevisionId(118)).toEqual({ revisionId: 118 })

    for (const value of ['118', 0, -1, 1.5, {}]) {
      expect(() => parseOptionalRevisionId(value)).toThrow('Invalid revision id.')
    }
  })
})
