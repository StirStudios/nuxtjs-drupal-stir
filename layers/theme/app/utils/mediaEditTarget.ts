import type { ComponentInternalInstance } from 'vue'
import type { MediaEditBundle, MediaEditTarget } from '#stir/types'

/** The props of every element the Drupal renderer draws. */
export const drupalElementProps = new WeakSet<object>()

/**
 * The images field Drupal lets the current user change for the element an
 * edit tab belongs to: the nearest Drupal element above the tab, from its
 * `<slot>MediaEdit` prop. Nested elements are their own nearest element, so
 * they never take their parent's.
 */
export function findElementMediaEdit(instance: ComponentInternalInstance | null): MediaEditTarget | null {
  for (let current = instance?.parent; current; current = current.parent) {
    const props = current.vnode.props

    if (props && drupalElementProps.has(props)) {
      const value = Object.entries(props).find(([key]) => key.endsWith('MediaEdit'))?.[1]

      return normalizeMediaEditTarget(value)
    }
  }

  return null
}

const text = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

function normalizeBundle(value: unknown): MediaEditBundle | null {
  if (!value || typeof value !== 'object') return null

  const bundle = value as Record<string, unknown>
  const id = text(bundle.id)
  const maxBytes = Number(bundle.maxBytes)

  if (!/^[a-z0-9_]+$/.test(id)) return null

  return {
    id,
    label: text(bundle.label) || id,
    extensions: text(bundle.extensions).toLowerCase(),
    maxBytes: Number.isFinite(maxBytes) && maxBytes > 0 ? maxBytes : 0,
    altRequired: bundle.altRequired === true,
  }
}

/**
 * Reads the `<field>MediaEdit` target Stir Tools sends beside a media field
 * to people who may change it. Anything malformed means no edit control.
 */
export function normalizeMediaEditTarget(value: unknown): MediaEditTarget | null {
  if (!value || typeof value !== 'object') return null

  const target = value as Record<string, unknown>
  const entityType = text(target.entityType)
  const entityId = text(target.entityId)
  const fieldName = text(target.fieldName)
  const cardinality = Number(target.cardinality)
  const bundles = (Array.isArray(target.bundles) ? target.bundles : [])
    .map(normalizeBundle)
    .filter((bundle): bundle is MediaEditBundle => bundle !== null)

  if (
    !/^[a-z0-9_]+$/.test(entityType)
    || !/^\d+$/.test(entityId)
    || !/^[a-z0-9_]+$/.test(fieldName)
    || !Number.isInteger(cardinality)
    || (cardinality < 1 && cardinality !== -1)
    || bundles.length === 0
  ) {
    return null
  }

  const limit = Number(target.limit)
  const minimum = Number(target.minimum)

  return {
    entityType,
    entityId,
    fieldName,
    cardinality,
    bundles,
    ...(Number.isInteger(limit) && limit > 0 ? { limit } : {}),
    ...(Number.isInteger(minimum) && minimum > 0 ? { minimum } : {}),
  }
}

export function entityMediaApiPath(target: MediaEditTarget): string {
  return ['/api/entity-media', target.entityType, target.entityId, target.fieldName].join('/')
}

export function mediaUploadApiPath(bundle: string): string {
  return `/api/media/upload/${bundle}`
}

/** The file input's `accept` list from Drupal's extensions, such as `.jpg,.png`. */
export function mediaAcceptList(bundle: MediaEditBundle): string {
  return bundle.extensions.split(/\s+/).filter(Boolean).map(extension => `.${extension}`).join(',')
}

/** Why a file cannot be uploaded to this media type, checked before sending it. */
export function mediaFileProblem(file: { name: string, size: number }, bundle: MediaEditBundle): string {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const allowed = bundle.extensions.split(/\s+/).filter(Boolean)

  if (allowed.length && !allowed.includes(extension)) {
    return `${file.name} is not an allowed file type (${allowed.join(', ')}).`
  }
  if (bundle.maxBytes && file.size > bundle.maxBytes) {
    return `${file.name} is larger than ${formatMediaBytes(bundle.maxBytes)}.`
  }

  return ''
}

export function formatMediaBytes(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${Math.round(bytes / (1024 * 1024))} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** The most items the page shows and the field takes; Infinity when unlimited. */
export function mediaFieldLimit(target: MediaEditTarget): number {
  const stored = target.cardinality === -1 ? Number.POSITIVE_INFINITY : target.cardinality

  return Math.min(stored, target.limit ?? Number.POSITIVE_INFINITY)
}

/** The window's description, saying how many images it takes. */
export function mediaFieldDescription(limit: number, minimum = 0): string {
  const atLeast = minimum > 1 ? ` Needs at least ${minimum}.` : ''

  if (limit === 1) return 'Shows one image. Upload one or choose it from the library.'
  if (Number.isFinite(limit) && minimum > 1 && minimum === limit) return `Needs exactly ${limit} images. Upload them or choose them from the library.`
  if (Number.isFinite(limit)) return `Shows up to ${limit} images.${atLeast} Upload them or choose them from the library.`
  if (minimum > 1) return `Needs at least ${minimum} images. Upload them or choose them from the library.`

  return 'Upload images or choose them from the library.'
}
