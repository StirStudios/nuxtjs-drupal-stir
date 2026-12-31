import { defineEventHandler, getQuery } from 'h3'
import { stirDrupalApiRequest } from '../../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../../foundation/shared/utils/drupalCeConfig'
import type { MediaLibraryPage } from '#stir/types'
import {
  buildMediaLibraryPath,
  createUpstreamMediaEditError,
  parseMediaBundle,
  parseMediaOrientation,
} from '../../utils/mediaEditApi'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const bundle = parseMediaBundle(query.bundle)
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''
  const orientation = parseMediaOrientation(query.orientation)
  const page = Math.max(0, Math.min(1000, Number.parseInt(String(query.page ?? 0), 10) || 0))
  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  try {
    return await stirDrupalApiRequest<MediaLibraryPage>(
      event,
      buildMediaLibraryPath(ceApiEndpoint),
      { method: 'GET', query: { bundle, page, ...(q ? { q } : {}), ...(orientation ? { orientation } : {}) }, forwardCookies: true },
    )
  }
  catch (error) {
    throw createUpstreamMediaEditError(error, 'Unable to load the media library.')
  }
})
