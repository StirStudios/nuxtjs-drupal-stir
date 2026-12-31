import { createError, defineEventHandler, getQuery } from 'h3'
import { stirDrupalApiRequest } from '../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../foundation/shared/utils/drupalCeConfig'
import type { LinkSearchResponse } from '#stir/types'
import { stirEditUpstreamError } from '../utils/entityFieldEdit'

/**
 * Finds pages by title for the link editor. Drupal returns only content the
 * person may view, and answers 403 to anyone who may not edit.
 */
export default defineEventHandler(async (event) => {
  const q = String(getQuery(event).q ?? '').trim()

  if (!q) return { items: [] } satisfies LinkSearchResponse
  if (q.length > 128) throw createError({ statusCode: 400, statusMessage: 'Search text is too long.' })

  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  try {
    return await stirDrupalApiRequest<LinkSearchResponse>(event, `${ceApiEndpoint}/stir-layout-builder/link/search?q=${encodeURIComponent(q)}`, {
      method: 'GET',
      forwardCookies: true,
    })
  }
  catch (error) {
    throw stirEditUpstreamError(error, 'Unable to search pages.')
  }
})
