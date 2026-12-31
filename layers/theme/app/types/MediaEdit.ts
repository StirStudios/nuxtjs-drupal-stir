/** One media type an editor may add to a field, from Drupal's `<field>MediaEdit`. */
export interface MediaEditBundle {
  id: string
  label: string
  /** Images can be uploaded here; videos are chosen from the library only. */
  kind: 'image' | 'video'
  upload: boolean
  /** Space-separated file extensions, as Drupal's file field lists them. */
  extensions: string
  maxBytes: number
  altRequired: boolean
}

/**
 * Sent by Stir Tools beside a media field only to people who may edit it and
 * create media. Saved at `/api/entity-media/{entityType}/{entityId}/{fieldName}`.
 */
export interface MediaEditTarget {
  entityType: string
  entityId: string
  fieldName: string
  /** Drupal storage cardinality; -1 is unlimited. */
  cardinality: number
  /**
   * The most items this field takes, set per type in Stir Tools (a Hero takes
   * 1), when fewer than it stores. Absent means no limit.
   */
  limit?: number
  /** The fewest items it needs, set the same way. Absent means none. */
  minimum?: number
  bundles: MediaEditBundle[]
}

export type MediaImageOrientation = 'landscape' | 'portrait' | 'square'

/**
 * A media item as the library, upload and field routes return it. `thumb` is
 * absent when Drupal has no real picture; `width`, `height` and `alt` come
 * with image media only.
 */
export interface MediaLibraryItem {
  mid: number
  bundle: string
  name: string
  thumb?: string
  width?: number
  height?: number
  alt?: string
  /** Stir Gin's orientation rule, worked out by Drupal; images only. */
  orientation?: MediaImageOrientation
}

export interface MediaLibraryPage {
  items: MediaLibraryItem[]
  next: number | null
}

export interface MediaUploadResponse {
  ok: boolean
  item: MediaLibraryItem
  altSource: 'editor' | 'auto' | 'none'
}

/** The error data of a 409 upload: the file is already in the library. */
export interface MediaUploadDuplicate {
  duplicate: true
  item: MediaLibraryItem
}

export interface MediaFieldResponse {
  ok: boolean
  /** Sent back on save; a changed host answers 409. Null when it has no revisions. */
  revisionId: number | null
  cardinality?: number
  items: MediaLibraryItem[]
  message?: string
}
