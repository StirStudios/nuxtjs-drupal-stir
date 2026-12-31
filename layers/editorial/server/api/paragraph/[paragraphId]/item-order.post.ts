import { createError, defineEventHandler, readBody } from 'h3'
import { stirDrupalApiRequest } from '../../../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../../../foundation/shared/utils/drupalCeConfig'
import type { ViewItemOrderResponse } from '#stir/types'
import {
  buildParagraphItemOrderPath,
  createUpstreamParagraphItemOrderError,
} from '../../../utils/paragraphItemOrderApi'
import { parseParagraphId } from '../../../utils/paragraphTextApi'

const isId = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0

export default defineEventHandler(async (event) => {
  assertStirSameOrigin(event)

  const paragraphId = parseParagraphId(event.context.params?.paragraphId)
  const body = await readBody<{ ids?: unknown, revisionId?: unknown, newItems?: unknown }>(event)
  const newItems = body?.newItems

  if (!Array.isArray(body?.ids) || !body.ids.every(isId) || !isId(body.revisionId)
    || (newItems !== undefined && newItems !== 'first' && newItems !== 'last')) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Item ids and a revision id are required.',
    })
  }

  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  try {
    return await stirDrupalApiRequest<ViewItemOrderResponse>(
      event,
      buildParagraphItemOrderPath(ceApiEndpoint, paragraphId),
      {
        method: 'POST',
        body: { ids: body.ids, revisionId: body.revisionId, ...(newItems ? { newItems } : {}) },
        enforceSameOrigin: false,
        forwardCookies: true,
      },
    )
  }
  catch (error) {
    throw createUpstreamParagraphItemOrderError(error, 'Unable to save the order.')
  }
})
