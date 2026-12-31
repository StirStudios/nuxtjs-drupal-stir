/**
 * In-place editing of one-off dates (Stir Tools contract). Drupal sends the
 * target beside a date field shown with `stir_smart_date`, to editors only.
 */
export interface DateEditTarget {
  entityType: string
  entityId: string
  fieldName: string
  editorMode: 'date'
  /** A date in the field repeats: edit it in the full form instead. */
  recurring: boolean
}

/**
 * One date. `start` and `end` are local clock times ("2026-11-05T19:00") in
 * `timezone`; Drupal converts, so the layer does no time zone maths. An end
 * equal to the start means no end time; all-day dates count the dates only.
 */
export interface DateEditItem {
  start: string
  end: string
  allDay: boolean
  timezone?: string
}

/** GET and POST answer of `/api/entity-dates/{type}/{id}/{field}`. */
export interface DateEditResponse {
  ok: boolean
  revisionId: number
  /** -1 for unlimited. */
  cardinality: number
  required: boolean
  recurring: boolean
  /** The time zone for new dates. */
  timezone: string
  items: DateEditItem[]
  message?: string
}
