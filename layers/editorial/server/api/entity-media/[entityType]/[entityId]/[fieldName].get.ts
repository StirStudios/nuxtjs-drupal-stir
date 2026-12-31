import { defineEventHandler } from 'h3'
import { stirDrupalApiRequest } from '../../../../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../../../../foundation/shared/utils/drupalCeConfig'
import type { MediaFieldResponse } from '#stir/types'
import { parseFormattedTextRouteTarget } from '../../../../utils/formattedTextApi'
import { buildEntityMediaPath, createUpstreamMediaEditError } from '../../../../utils/mediaEditApi'

export default defineEventHandler(async (event) => {
  const target = parseFormattedTextRouteTarget(event.context.params)
  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  try {
    return await stirDrupalApiRequest<MediaFieldResponse>(
      event,
      buildEntityMediaPath(ceApiEndpoint, target),
      { method: 'GET', forwardCookies: true },
    )
  }
  catch (error) {
    throw createUpstreamMediaEditError(error, 'Unable to load the media.')
  }
})
