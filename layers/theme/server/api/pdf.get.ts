import { createError, defineEventHandler, getQuery, setResponseHeader } from 'h3'
import {
  createStirDrupalUpstreamError,
  forwardStirDrupalCacheHeaders,
  stirDrupalApiFetch,
} from '../../../foundation/server/utils/stirDrupalApi'

const FORWARDED_FILE_HEADERS = ['content-length', 'content-disposition'] as const

// Where a site has no CDN (local sites), Drupal hands out PDF addresses on its
// own host, which the browser's PDF viewer cannot read across origins. This
// reads the public file from Drupal for it, as IPX does for images. Only a
// `.pdf` path is accepted, and only a PDF is passed on.
export default defineEventHandler(async (event) => {
  const { src } = getQuery(event)
  // `src` is a URL path, still percent-encoded as Drupal wrote it.
  const path = typeof src === 'string' && src.startsWith('/') && !src.startsWith('//') ? src : ''

  if (!/\.pdf$/i.test(path) || /\.\.|%2e%2e|%00|\0/i.test(path)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid PDF source.' })
  }

  let response

  try {
    response = await stirDrupalApiFetch<ReadableStream>(event, path, {
      method: 'GET',
      responseType: 'stream',
    })
  } catch (error) {
    throw createStirDrupalUpstreamError(error, 'Failed to load the PDF.')
  }

  if (!/^application\/pdf\b/i.test(response.headers.get('content-type') ?? '')) {
    throw createError({ statusCode: 404, statusMessage: 'PDF not found.' })
  }

  forwardStirDrupalCacheHeaders(event, response.headers)

  for (const name of FORWARDED_FILE_HEADERS) {
    const value = response.headers.get(name)

    if (value) setResponseHeader(event, name, value)
  }
  setResponseHeader(event, 'content-type', 'application/pdf')
  setResponseHeader(event, 'x-content-type-options', 'nosniff')

  return response._data
})
