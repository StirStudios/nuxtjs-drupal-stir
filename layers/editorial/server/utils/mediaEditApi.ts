import { createError } from 'h3'
import type { MediaLibraryItem } from '#stir/types'
import {
  createStirDrupalUpstreamError,
  getStirDrupalStatusCode,
} from '../../../foundation/server/utils/stirDrupalApi'
import type { FormattedTextRouteTarget } from './formattedTextApi'

/**
 * A media type's machine name. Names differ per site, so any is passed on:
 * Drupal decides which types may be listed, chosen or uploaded.
 */
const MEDIA_BUNDLE_PATTERN = /^[a-z0-9_]{1,32}$/

/**
 * The most one upload may send through Nitro. The body is streamed on, so this
 * guards the route, not memory; Drupal's field limit is the real one.
 */
export const MEDIA_UPLOAD_MAX_BYTES = 64 * 1024 * 1024

/** Drupal checks for a copy and may write alt text, which can take 45 s. */
export const MEDIA_UPLOAD_TIMEOUT_MS = 120_000

export function parseMediaBundle(value: unknown): string {
  const bundle = typeof value === 'string' ? value.trim() : ''

  if (!MEDIA_BUNDLE_PATTERN.test(bundle)) {
    throw createError({ statusCode: 400, statusMessage: 'Unsupported media type.' })
  }

  return bundle
}

/** Stir Gin's image orientations; anything else means no orientation filter. */
export function parseMediaOrientation(value: unknown): string {
  return value === 'landscape' || value === 'portrait' || value === 'square' ? value : ''
}

export function buildMediaUploadPath(ceApiEndpoint: string, bundle: string): string {
  return `${ceApiEndpoint}/stir-layout-builder/media/upload/${bundle}`
}

export function buildMediaLibraryPath(ceApiEndpoint: string): string {
  return `${ceApiEndpoint}/stir-layout-builder/media/library`
}

export function buildEntityMediaPath(ceApiEndpoint: string, target: FormattedTextRouteTarget): string {
  const { entityType, entityId, fieldName } = target

  return `${ceApiEndpoint}/stir-layout-builder/entity/${entityType}/${entityId}/${fieldName}/media`
}

const upstreamData = (error: unknown) =>
  (error as { data?: { message?: unknown, duplicate?: unknown, item?: unknown } } | null)?.data

const isLibraryItem = (value: unknown): value is MediaLibraryItem => {
  const item = value as Partial<MediaLibraryItem> | null

  return Boolean(item)
    && Number.isInteger(item?.mid)
    && typeof item?.name === 'string'
}

/**
 * Drupal words its 4xx answers for editors (a wrong file, missing alt text, a
 * changed page), so those reach the panel as they are. A 409 duplicate upload
 * keeps the existing item, so the editor can use it instead.
 */
export function createUpstreamMediaEditError(error: unknown, fallbackMessage: string) {
  const status = getStirDrupalStatusCode(error)
  const data = upstreamData(error)
  const message = status !== undefined && status >= 400 && status < 500
    && typeof data?.message === 'string' && data.message
    ? data.message
    : fallbackMessage

  if (status === 409 && data?.duplicate === true && isLibraryItem(data.item)) {
    return createError({
      statusCode: 409,
      statusMessage: message,
      data: { duplicate: true, item: data.item },
    })
  }

  return createStirDrupalUpstreamError(error, message)
}
