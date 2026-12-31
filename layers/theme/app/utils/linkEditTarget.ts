import type { LinkEditTarget } from '../types/LinkEdit'
import { readFieldEditTarget } from './dateEditTarget'

const TITLE_MODES = ['disabled', 'optional', 'required'] as const
const LINK_TYPES = ['internal', 'external', 'both'] as const

/** The target Drupal sent, or null when it is missing or malformed. */
export function normalizeLinkEditTarget(value: unknown): LinkEditTarget | null {
  const read = readFieldEditTarget(value, 'link')

  if (!read) return null

  const titleMode = TITLE_MODES.find(mode => mode === read.raw.titleMode) ?? 'optional'
  const linkType = LINK_TYPES.find(type => type === read.raw.linkType) ?? 'both'

  return { ...read.field, editorMode: 'link', titleMode, linkType }
}

export function linkEditApiPath(target: LinkEditTarget): string {
  return `/api/entity-links/${target.entityType}/${target.entityId}/${target.fieldName}`
}
