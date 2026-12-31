import { createError, defineEventHandler, readBody } from 'h3'
import { stirDrupalApiRequest } from '../../../../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../../../../foundation/shared/utils/drupalCeConfig'
import type { MediaFieldResponse } from '#stir/types'
import { parseFormattedTextRouteTarget } from '../../../../utils/formattedTextApi'
import { buildEntityMediaPath, createUpstreamMediaEditError } from '../../../../utils/mediaEditApi'

interface MediaFieldItemPayload {
  mid: number
  alt?: string
}

const parseItems = (value: unknown): MediaFieldItemPayload[] => {
  if (!Array.isArray(value) || value.length > 200) {
    throw createError({ statusCode: 400, statusMessage: 'A list of media items is required.' })
  }

  return value.map((item) => {
    const { mid, alt } = (item ?? {}) as { mid?: unknown, alt?: unknown }

    if (!Number.isInteger(mid) || (mid as number) <= 0 || (alt !== undefined && typeof alt !== 'string')) {
      throw createError({ statusCode: 400, statusMessage: 'Invalid media item.' })
    }

    return alt === undefined ? { mid: mid as number } : { mid: mid as number, alt: alt.slice(0, 512) }
  })
}

export default defineEventHandler(async (event) => {
  assertStirSameOrigin(event)

  const target = parseFormattedTextRouteTarget(event.context.params)
  const body = await readBody<{ items?: unknown, revisionId?: unknown }>(event)
  const items = parseItems(body?.items)
  const revisionId = body?.revisionId ?? null

  // The list replaces the field, so Drupal refuses a stale one (409).
  if (revisionId !== null && (!Number.isInteger(revisionId) || (revisionId as number) <= 0)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid revision id.' })
  }
  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  try {
    return await stirDrupalApiRequest<MediaFieldResponse>(
      event,
      buildEntityMediaPath(ceApiEndpoint, target),
      {
        method: 'POST',
        body: { items, revisionId },
        enforceSameOrigin: false,
        forwardCookies: true,
      },
    )
  }
  catch (error) {
    throw createUpstreamMediaEditError(error, 'Unable to save the media.')
  }
})
