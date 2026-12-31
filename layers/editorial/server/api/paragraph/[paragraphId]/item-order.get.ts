import { defineEventHandler } from 'h3'
import { stirDrupalApiRequest } from '../../../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../../../foundation/shared/utils/drupalCeConfig'
import type { ViewItemOrderResponse } from '#stir/types'
import {
  buildParagraphItemOrderPath,
  createUpstreamParagraphItemOrderError,
} from '../../../utils/paragraphItemOrderApi'
import { parseParagraphId } from '../../../utils/paragraphTextApi'

export default defineEventHandler(async (event) => {
  const paragraphId = parseParagraphId(event.context.params?.paragraphId)
  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  try {
    return await stirDrupalApiRequest<ViewItemOrderResponse>(
      event,
      buildParagraphItemOrderPath(ceApiEndpoint, paragraphId),
      { method: 'GET', forwardCookies: true },
    )
  }
  catch (error) {
    throw createUpstreamParagraphItemOrderError(error, 'Unable to load the items.')
  }
})
