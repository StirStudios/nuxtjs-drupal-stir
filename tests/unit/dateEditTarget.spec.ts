import { describe, expect, it } from 'vitest'
import { dateEditApiPath, normalizeDateEditTarget } from '../../layers/theme/app/utils/dateEditTarget'

describe('date edit targets', () => {
  it('accepts the target Drupal sends and builds its route', () => {
    const target = normalizeDateEditTarget({ entityType: 'node', entityId: 1939, fieldName: 'field_when', editorMode: 'date', recurring: false })

    expect(target).toEqual({ entityType: 'node', entityId: '1939', fieldName: 'field_when', editorMode: 'date', recurring: false })
    expect(dateEditApiPath(target!)).toBe('/api/entity-dates/node/1939/field_when')
  })

  it('refuses anything else', () => {
    expect(normalizeDateEditTarget(undefined)).toBeNull()
    expect(normalizeDateEditTarget({ entityType: 'node', entityId: 1, fieldName: 'f', editorMode: 'plain' })).toBeNull()
    expect(normalizeDateEditTarget({ entityType: 'node', entityId: '1/../2', fieldName: 'f', editorMode: 'date' })).toBeNull()
    expect(normalizeDateEditTarget({ entityType: 'Node', entityId: 1, fieldName: 'f', editorMode: 'date' })).toBeNull()
  })
})
