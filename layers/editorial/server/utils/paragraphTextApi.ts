import { createError, readBody } from 'h3'
import type { H3Event } from 'h3'
import { stirDrupalApiRequest } from '../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../foundation/shared/utils/drupalCeConfig'
import { createEditorUpstreamError, parseOptionalRevisionId } from './editorUpstreamError'

export function parseParagraphId(value: unknown): number {
  const paragraphId = Number(value)

  if (!Number.isInteger(paragraphId) || paragraphId <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid paragraph id.',
    })
  }

  return paragraphId
}

export function buildParagraphTextPath(ceApiEndpoint: string, paragraphId: number): string {
  return `${ceApiEndpoint}/stir-layout-builder/paragraph/${paragraphId}/text`
}

export function createUpstreamParagraphTextError(error: unknown, fallbackMessage: string) {
  return createEditorUpstreamError(
    error,
    fallbackMessage,
    'This content has changed or requires editing in Drupal. Reload before trying again.',
  )
}

export function parseTextValue(value: unknown): string {
  if (typeof value !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Text is required.' })
  }
  return value
}

/**
 * Saves one text field to Drupal from a POST of `{ text, revisionId? }`. A
 * revision id makes Drupal refuse the save if the text changed since it was
 * read; its 409 reaches the editor in Drupal's words.
 */
export async function saveTextToDrupal(event: H3Event, path: (ceApiEndpoint: string) => string, fallbackMessage: string) {
  const body = await readBody<{ text?: unknown, revisionId?: unknown }>(event)
  const text = parseTextValue(body?.text)
  const revision = parseOptionalRevisionId(body?.revisionId)
  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  try {
    return await stirDrupalApiRequest<{ ok: boolean, message?: string, revisionId?: number | null }>(
      event,
      path(ceApiEndpoint),
      { method: 'POST', body: { text, ...revision }, enforceSameOrigin: false, forwardCookies: true },
    )
  }
  catch (error) {
    throw createUpstreamParagraphTextError(error, fallbackMessage)
  }
}
