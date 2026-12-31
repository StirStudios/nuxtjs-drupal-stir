import { createError } from 'h3'
import {
  createStirDrupalUpstreamError,
  getStirDrupalStatusCode,
} from '../../../foundation/server/utils/stirDrupalApi'

/**
 * Drupal words its 400 and 409 answers for editors (changed content, an
 * unknown item), so those reach the editor as they are; anything else gets
 * `fallbackMessage`, and a 409 without words gets `conflictMessage`.
 */
export function createEditorUpstreamError(error: unknown, fallbackMessage: string, conflictMessage = fallbackMessage) {
  const status = getStirDrupalStatusCode(error)
  const message = (error as { data?: { message?: unknown } } | null)?.data?.message

  if ((status === 400 || status === 409) && typeof message === 'string' && message) {
    return createStirDrupalUpstreamError(error, message)
  }

  return createStirDrupalUpstreamError(error, status === 409 ? conflictMessage : fallbackMessage)
}

/**
 * A save's optional `revisionId`: left out (nothing is checked), null (content
 * without revisions) or a positive integer. Anything else is refused.
 */
export function parseOptionalRevisionId(value: unknown): { revisionId?: number | null } {
  if (value === undefined) return {}
  if (value === null || (Number.isInteger(value) && (value as number) > 0)) return { revisionId: value as number | null }

  throw createError({ statusCode: 400, statusMessage: 'Invalid revision id.' })
}
