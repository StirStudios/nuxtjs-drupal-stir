import { createError, defineEventHandler, readBody } from 'h3'
import {
  createStirDrupalUpstreamError,
  getStirDrupalStatusCode,
  stirDrupalApiRequest,
} from '../../../../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../../../../foundation/shared/utils/drupalCeConfig'
import type { DateEditItem, DateEditResponse } from '#stir/types'
import { parseFormattedTextRouteTarget } from '../../../../utils/formattedTextApi'

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/

function parseBody(body: { items?: unknown, revisionId?: unknown } | null): { items: DateEditItem[], revisionId: number } {
  const revisionId = body?.revisionId
  const items = body?.items

  if (!Number.isInteger(revisionId) || (revisionId as number) <= 0 || !Array.isArray(items) || items.length > 100) {
    throw createError({ statusCode: 400, statusMessage: 'A list of dates and a revision id are required.' })
  }

  return {
    revisionId: revisionId as number,
    items: items.map((item) => {
      const { start, end, allDay, timezone } = (item ?? {}) as Record<string, unknown>

      if (
        typeof start !== 'string' || !LOCAL_TIME.test(start)
        || typeof end !== 'string' || !LOCAL_TIME.test(end)
        || typeof allDay !== 'boolean'
        || (timezone !== undefined && (typeof timezone !== 'string' || timezone.length > 64))
      ) {
        throw createError({ statusCode: 400, statusMessage: 'Invalid date.' })
      }

      return { start, end, allDay, ...(timezone ? { timezone } : {}) }
    }),
  }
}

/**
 * Reads and saves one entity's one-off dates through Stir Tools. Drupal words
 * its 4xx answers for editors (a changed page, an end before the start, a
 * repeating date), so those reach the editor as they are.
 */
export default defineEventHandler(async (event) => {
  const method = event.method

  if (method !== 'GET' && method !== 'POST') {
    throw createError({ statusCode: 405, statusMessage: 'Method not allowed.' })
  }

  const target = parseFormattedTextRouteTarget(event.context.params)
  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)
  const path = `${ceApiEndpoint}/stir-layout-builder/entity/${target.entityType}/${target.entityId}/${target.fieldName}/dates`
  let body: ReturnType<typeof parseBody> | undefined

  if (method === 'POST') {
    assertStirSameOrigin(event)
    body = parseBody(await readBody(event))
  }

  try {
    return await stirDrupalApiRequest<DateEditResponse>(event, path, {
      method,
      ...(body ? { body, enforceSameOrigin: false } : {}),
      forwardCookies: true,
    })
  }
  catch (error) {
    const status = getStirDrupalStatusCode(error) ?? 0
    const message = (error as { data?: { message?: unknown } } | null)?.data?.message

    throw createStirDrupalUpstreamError(
      error,
      status >= 400 && status < 500 && typeof message === 'string' && message
        ? message
        : method === 'POST' ? 'Unable to save the dates.' : 'Unable to load the dates.',
    )
  }
})
