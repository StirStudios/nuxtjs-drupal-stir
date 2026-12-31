export interface FormattedTextEditTarget {
  entityType: string
  entityId: number | string
  fieldName: string
  /** `line`: a one-line value, such as a price, saved with Enter. */
  editorMode?: 'formatted' | 'plain' | 'heading' | 'line'
}

export interface EditableRichTextProps {
  id?: number | string
  uuid?: string
  parentUuid?: string
  text?: string
  textSource?: string
  classes?: string
  direction?: string
  editLink?: string
  editTarget?: unknown
  /** Names the field for editors and screen readers: "Edit price". */
  label?: string
}
