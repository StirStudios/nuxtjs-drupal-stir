import { createError, defineEventHandler, getQuery, setResponseHeader } from 'h3'
import {
  createStirDrupalUpstreamError,
  forwardStirDrupalCacheHeaders,
  stirDrupalApiFetch,
} from '../../../foundation/server/utils/stirDrupalApi'

const FORWARDED_FILE_HEADERS = ['content-type', 'content-length', 'content-disposition'] as const

// Drupal's PDF endpoint, relayed so the PDF viewer reads documents from the
// site's own origin. Drupal checks that `src` is a public PDF.
export default defineEventHandler(async (event) => {
  const { src } = getQuery(event)

  if (typeof src !== 'string' || !src.startsWith('/')) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid PDF source.' })
  }

  try {
    const response = await stirDrupalApiFetch<ReadableStream>(event, '/api/pdf', {
      method: 'GET',
      query: { src },
      responseType: 'stream',
    })

    forwardStirDrupalCacheHeaders(event, response.headers)

    for (const name of FORWARDED_FILE_HEADERS) {
      const value = response.headers.get(name)

      if (value) setResponseHeader(event, name, value)
    }
    setResponseHeader(event, 'x-content-type-options', 'nosniff')

    return response._data
  } catch (error) {
    throw createStirDrupalUpstreamError(error, 'Failed to load the PDF.')
  }
})
