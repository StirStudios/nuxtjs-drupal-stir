/**
 * In-place editing of a link field (Stir Tools contract). Drupal sends the
 * target beside a link shown with `stir_editable_link`, to editors only, for
 * empty fields too.
 */
export interface LinkEditTarget {
  entityType: string
  entityId: string
  fieldName: string
  editorMode: 'link'
  /** Whether the field takes link text: none, optional, or required. */
  titleMode: 'disabled' | 'optional' | 'required'
  /** Which addresses the field accepts. */
  linkType: 'internal' | 'external' | 'both'
}

/**
 * One link. `uri` is the stored value ("entity:node/12", "internal:/about",
 * "https://…"), sent back unchanged when untouched; a typed "/about" is
 * stored as `internal:` by Drupal. `label` is for editors: the page title for
 * a page link, else the address.
 */
export interface LinkEditItem {
  uri: string
  title: string
  label: string
}

/** GET and POST answer of `/api/entity-links/{type}/{id}/{field}`. */
export interface LinkEditResponse {
  ok: boolean
  revisionId: number
  /** -1 for unlimited. */
  cardinality: number
  required: boolean
  titleMode: LinkEditTarget['titleMode']
  linkType: LinkEditTarget['linkType']
  items: LinkEditItem[]
  message?: string
}

/** A page the link editor offers, from `/api/link-search?q=`. */
export interface LinkSearchItem {
  uri: string
  label: string
  type: string
  path: string
}

export interface LinkSearchResponse {
  items: LinkSearchItem[]
}
