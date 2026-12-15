import type { WebformFieldProps } from '#stir/types'

export type WebformOptionsLayout = {
  orientation: 'horizontal' | 'vertical'
  /** Grid classes for a column layout, written out so Tailwind finds them. */
  columns?: string
}

const COLUMNS: Record<string, string> = {
  two_columns: 'grid gap-x-6 gap-y-2 sm:grid-cols-2',
  three_columns: 'grid gap-x-6 gap-y-2 sm:grid-cols-3',
  four_columns: 'grid gap-x-6 gap-y-2 sm:grid-cols-2 md:grid-cols-4',
  five_columns: 'grid gap-x-6 gap-y-2 sm:grid-cols-3 md:grid-cols-5',
  six_columns: 'grid gap-x-6 gap-y-2 sm:grid-cols-3 md:grid-cols-6',
}

const warned = new Set<string>()

/**
 * How a radios or checkboxes field lays out its options, from Webform's
 * `#options_display`. The layer's old `#orientation: horizontal` still
 * works for now, with a deprecation warning.
 */
export function resolveWebformOptionsLayout(field: WebformFieldProps): WebformOptionsLayout {
  const display = field['#options_display']

  if (display && COLUMNS[display]) return { orientation: 'vertical', columns: COLUMNS[display] }
  if (display === 'side_by_side' || display === 'buttons_horizontal') return { orientation: 'horizontal' }
  if (display) return { orientation: 'vertical' }

  if (field['#orientation'] !== undefined) {
    const name = String(field['#name'] ?? '')

    if (!warned.has(name)) {
      warned.add(name)
      console.warn(`[stir-webform] ${name}: #orientation is deprecated and will be removed in the next release. Use Webform's #options_display: side_by_side.`)
    }
  }

  return { orientation: field['#orientation'] === 'horizontal' ? 'horizontal' : 'vertical' }
}
