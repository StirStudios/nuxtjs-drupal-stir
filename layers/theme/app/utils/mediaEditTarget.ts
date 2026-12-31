import type { ComponentInternalInstance } from 'vue'
import type { MediaEditBundle, MediaEditTarget } from '#stir/types'

/**
 * The images field Drupal lets the current user change for the element an
 * edit tab belongs to: the nearest component above the tab whose props carry a
 * `<slot>MediaEdit` target for that same element. `belongs` checks the
 * element (its paragraph id or edit link), so a nested element never takes a
 * parent's field; props survive cloned and re-mapped nodes (Views, carousels).
 */
export function findElementMediaEdit(
  instance: ComponentInternalInstance | null,
  belongs: (target: MediaEditTarget) => boolean,
): MediaEditTarget | null {
  for (let current = instance?.parent; current; current = current.parent) {
    for (const [key, value] of Object.entries(current.vnode.props ?? {})) {
      if (!key.endsWith('MediaEdit')) continue

      const target = normalizeMediaEditTarget(value)

      if (target && belongs(target)) return target
    }
  }

  return null
}

/**
 * Whether an edit tab's paragraph id, or the entity its edit link edits (the
 * one before `/edit`, not a host earlier in the path), is this target's.
 */
export function mediaEditBelongsTo(target: MediaEditTarget, id?: number | string, link?: string): boolean {
  if (id !== undefined && id !== null && id !== '') return String(id) === target.entityId

  return Boolean(link && new RegExp(`/${target.entityType}s?/${target.entityId}/edit(?:$|[/?#])`).test(link))
}

const text = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''

function normalizeBundle(value: unknown): MediaEditBundle | null {
  if (!value || typeof value !== 'object') return null

  const bundle = value as Record<string, unknown>
  const id = text(bundle.id)
  const maxBytes = Number(bundle.maxBytes)

  if (!/^[a-z0-9_]+$/.test(id)) return null

  // Stir Tools before contract 1.62.0 sent images only, without a kind.
  const kind = bundle.kind === 'video' ? 'video' : 'image'

  return {
    id,
    label: text(bundle.label) || id,
    kind,
    upload: kind === 'image' && bundle.upload !== false,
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

/** What a field holds, for its labels: images, videos or both (media). */
export interface MediaFieldNoun {
  one: string
  many: string
}

export function mediaFieldNoun(target: MediaEditTarget): MediaFieldNoun {
  const kinds = new Set(target.bundles.map(bundle => bundle.kind))

  if (kinds.size > 1) return { one: 'media item', many: 'media items' }

  return kinds.has('video') ? { one: 'video', many: 'videos' } : { one: 'image', many: 'images' }
}

/**
 * The media tab's label and the window's title: Change image, Change videos,
 * or Change media for a field that takes both.
 */
export function mediaFieldAction(target: MediaEditTarget): { title: string, ariaLabel: string } {
  const single = mediaFieldLimit(target) === 1
  const { one, many } = mediaFieldNoun(target)

  if (one === 'media item') {
    return { title: 'Change media', ariaLabel: single ? 'Change this media' : 'Change the media in this block' }
  }

  return single
    ? { title: `Change ${one}`, ariaLabel: `Change this ${one}` }
    : { title: `Change ${many}`, ariaLabel: `Change the ${many} in this block` }
}

/**
 * The window's description, saying how many items it takes and where they come
 * from: uploaded or from the library, or the library alone for videos.
 */
export function mediaFieldDescription(
  limit: number,
  minimum = 0,
  noun: MediaFieldNoun = { one: 'image', many: 'images' },
  upload = true,
): string {
  const { one, many } = noun
  const atLeast = minimum > 1 ? ` Needs at least ${minimum}.` : ''
  const source = upload ? 'Upload them or choose them from the library.' : 'Choose them from the library.'

  if (limit === 1) return `Shows one ${one}. ${upload ? 'Upload one or choose it from the library.' : 'Choose it from the library.'}`
  if (Number.isFinite(limit) && minimum > 1 && minimum === limit) return `Needs exactly ${limit} ${many}. ${source}`
  if (Number.isFinite(limit)) return `Shows up to ${limit} ${many}.${atLeast} ${source}`
  if (minimum > 1) return `Needs at least ${minimum} ${many}. ${source}`

  return upload ? `Upload ${many} or choose them from the library.` : `Choose ${many} from the library.`
}
