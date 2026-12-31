import { createError, defineEventHandler, getRequestHeader, getRequestWebStream } from 'h3'
import { stirDrupalApiRequest } from '../../../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../../../foundation/shared/utils/drupalCeConfig'
import type { MediaUploadResponse } from '#stir/types'
import {
  buildMediaUploadPath,
  createUpstreamMediaEditError,
  MEDIA_UPLOAD_MAX_BYTES,
  MEDIA_UPLOAD_TIMEOUT_MS,
  parseMediaBundle,
} from '../../../utils/mediaEditApi'

// One file per request, streamed to Drupal unread so a large image never sits
// in Nitro's memory. Drupal validates the file against the media type's field.
export default defineEventHandler(async (event) => {
  assertStirSameOrigin(event)

  const bundle = parseMediaBundle(event.context.params?.mediaType)
  const contentType = getRequestHeader(event, 'content-type') || ''
  const contentLength = Number(getRequestHeader(event, 'content-length'))

  if (!contentType.startsWith('multipart/form-data')) {
    throw createError({ statusCode: 415, statusMessage: 'Send the file as multipart form data.' })
  }
  if (!Number.isInteger(contentLength) || contentLength <= 0) {
    throw createError({ statusCode: 411, statusMessage: 'The upload size is required.' })
  }
  if (contentLength > MEDIA_UPLOAD_MAX_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'This file is too large to upload.' })
  }

  const body = getRequestWebStream(event)

  if (!body) {
    throw createError({ statusCode: 400, statusMessage: 'No file was sent.' })
  }

  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  try {
    return await stirDrupalApiRequest<MediaUploadResponse>(
      event,
      buildMediaUploadPath(ceApiEndpoint, bundle),
      {
        method: 'POST',
        body,
        headers: { 'content-type': contentType, 'content-length': String(contentLength) },
        enforceSameOrigin: false,
        forwardCookies: true,
        timeoutMs: MEDIA_UPLOAD_TIMEOUT_MS,
      },
    )
  }
  catch (error) {
    throw createUpstreamMediaEditError(error, 'Unable to upload the file.')
  }
})
