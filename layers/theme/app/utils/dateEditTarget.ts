import type { DateEditTarget } from '../types/DateEdit'

const MACHINE_NAME = /^[a-z0-9_]+$/

/**
 * The entity and field of a target Drupal sent with this `editorMode`, with
 * the raw target for its other keys, or null when it is missing or malformed.
 */
export function readFieldEditTarget(value: unknown, editorMode: string) {
  const target = value as Record<string, unknown> | null

  if (!target || typeof target !== 'object' || target.editorMode !== editorMode) return null

  const entityId = String(target.entityId ?? '')

  if (
    typeof target.entityType !== 'string' || !MACHINE_NAME.test(target.entityType)
    || !/^[1-9]\d*$/.test(entityId)
    || typeof target.fieldName !== 'string' || !MACHINE_NAME.test(target.fieldName)
  ) return null

  return { field: { entityType: target.entityType, entityId, fieldName: target.fieldName }, raw: target }
}

/** Names a field on the page, so its tab is found again after a save. */
export function fieldEditId(target: { entityType: string, entityId: string, fieldName: string }): string {
  return `${target.entityType}/${target.entityId}/${target.fieldName}`
}

/** The target Drupal sent, or null when it is missing or malformed. */
export function normalizeDateEditTarget(value: unknown): DateEditTarget | null {
  const read = readFieldEditTarget(value, 'date')

  return read && { ...read.field, editorMode: 'date', recurring: read.raw.recurring === true }
}

export function dateEditApiPath(target: DateEditTarget): string {
  return `/api/entity-dates/${target.entityType}/${target.entityId}/${target.fieldName}`
}
