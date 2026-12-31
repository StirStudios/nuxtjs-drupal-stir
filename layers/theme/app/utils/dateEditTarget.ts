import type { DateEditTarget } from '../types/DateEdit'

const MACHINE_NAME = /^[a-z0-9_]+$/

/** The target Drupal sent, or null when it is missing or malformed. */
export function normalizeDateEditTarget(value: unknown): DateEditTarget | null {
  const target = value as Partial<Record<keyof DateEditTarget, unknown>> | null

  if (!target || typeof target !== 'object' || target.editorMode !== 'date') return null

  const entityId = String(target.entityId ?? '')

  if (
    typeof target.entityType !== 'string' || !MACHINE_NAME.test(target.entityType)
    || !/^[1-9]\d*$/.test(entityId)
    || typeof target.fieldName !== 'string' || !MACHINE_NAME.test(target.fieldName)
  ) return null

  return {
    entityType: target.entityType,
    entityId,
    fieldName: target.fieldName,
    editorMode: 'date',
    recurring: target.recurring === true,
  }
}

export function dateEditApiPath(target: DateEditTarget): string {
  return `/api/entity-dates/${target.entityType}/${target.entityId}/${target.fieldName}`
}
