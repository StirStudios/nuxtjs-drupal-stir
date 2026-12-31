import { describe, expect, it } from 'vitest'
import fixture from '../../contracts/stir-tools/v1/fixtures/editable-link-target.json'
import { linkEditApiPath, normalizeLinkEditTarget } from '../../layers/theme/app/utils/linkEditTarget'

describe('link edit targets', () => {
  it('accepts the target Drupal sends and builds its route', () => {
    const target = normalizeLinkEditTarget({ entityType: 'paragraph', entityId: 12, fieldName: 'field_link', editorMode: 'link', titleMode: 'required', linkType: 'internal' })

    expect(target).toEqual({ entityType: 'paragraph', entityId: '12', fieldName: 'field_link', editorMode: 'link', titleMode: 'required', linkType: 'internal' })
    expect(linkEditApiPath(target!)).toBe('/api/entity-links/paragraph/12/field_link')
  })

  it('reads the target in the Stir Tools contract', () => {
    expect(normalizeLinkEditTarget(fixture)).toEqual(fixture)
  })

  it('falls back to optional text and any address for unknown settings', () => {
    expect(normalizeLinkEditTarget({ entityType: 'paragraph', entityId: 1, fieldName: 'field_link', editorMode: 'link', titleMode: 'maybe' }))
      .toMatchObject({ titleMode: 'optional', linkType: 'both' })
  })

  it('refuses anything else', () => {
    expect(normalizeLinkEditTarget(undefined)).toBeNull()
    expect(normalizeLinkEditTarget({ entityType: 'paragraph', entityId: 1, fieldName: 'f', editorMode: 'date' })).toBeNull()
    expect(normalizeLinkEditTarget({ entityType: 'paragraph', entityId: '1/../2', fieldName: 'f', editorMode: 'link' })).toBeNull()
  })
})
