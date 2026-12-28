const telInvalidCharacterRegex = /[^0-9\s\-().+]/
const telInvalidCharactersGlobalRegex = /[^0-9\s\-().+]/g
const plusCharacterRegex = /\+/g
const digitsGlobalRegex = /\D/g

export const telPattern = '\\+?[0-9\\s\\-\\(\\)\\.]{7,20}'

export function isTelCharacterAllowed(value: string): boolean {
  return !telInvalidCharacterRegex.test(value)
}

export function shouldPreventTelBeforeInput(data?: string | null): boolean {
  if (!data) return false

  return !isTelCharacterAllowed(data)
}

// Autofill in Chrome fires a keydown that has no key.
export function shouldPreventTelKeydown(
  key: string | undefined,
  keyModifiers: { metaKey?: boolean, ctrlKey?: boolean, altKey?: boolean } = {},
): boolean {
  if (keyModifiers.metaKey || keyModifiers.ctrlKey || keyModifiers.altKey) return false
  if (key?.length !== 1) return false

  return !isTelCharacterAllowed(key)
}

export function sanitizeTelValue(value: unknown): string {
  const stripped = String(value ?? '').replace(telInvalidCharactersGlobalRegex, '')

  if (!stripped.includes('+')) return stripped

  const withoutPlus = stripped.replace(plusCharacterRegex, '')

  return stripped.startsWith('+') ? `+${withoutPlus}` : withoutPlus
}

function formatUsPhoneBody(digits: string): string {
  const area = digits.slice(0, 3)
  const prefix = digits.slice(3, 6)
  const line = digits.slice(6, 10)

  if (!area) return ''
  if (!prefix) return `(${area}`
  if (!line) return `(${area}) ${prefix}`

  return `(${area}) ${prefix}-${line}`
}

// Formats a number US-style only while it can still be one: up to 10 digits,
// or +1 and up to 10 more. Any other number, such as +44, or one with more
// digits, keeps every digit, so a visitor abroad never loses any.
export function formatTelDisplayValue(value: unknown): string {
  const sanitized = sanitizeTelValue(value)
  const hasLeadingPlus = sanitized.startsWith('+')
  const digits = sanitized.replace(digitsGlobalRegex, '')

  if (!digits) return hasLeadingPlus ? '+' : ''

  if (hasLeadingPlus && digits.startsWith('1') && digits.length <= 11) {
    const formattedLocal = formatUsPhoneBody(digits.slice(1))

    return formattedLocal ? `+1 ${formattedLocal}` : '+1'
  }

  // An international number keeps the visitor's own spacing.
  if (hasLeadingPlus) return sanitized
  if (digits.length <= 10) return formatUsPhoneBody(digits)

  // Too long for a US number: drop the US formatting it had while shorter.
  return digits
}

export function normalizeNumberBounds(
  min: unknown,
  max: unknown,
  minimumAllowedValue = 1,
): { min: number, max?: number } {
  const minValue = Number(min)
  const normalizedMin = Number.isFinite(minValue)
    ? Math.max(minimumAllowedValue, minValue)
    : minimumAllowedValue

  const maxValue = Number(max)
  const normalizedMax = Number.isFinite(maxValue)
    ? Math.max(normalizedMin, maxValue)
    : undefined

  return {
    min: normalizedMin,
    max: normalizedMax,
  }
}

// Drupal's #maxlength, or Webform's character counter maximum when that is
// lower. Word counters are left to server validation.
export function textMaxLength(field: Record<string, unknown>): number | undefined {
  const limits = [field['#maxlength'], field['#counter_type'] === 'character' ? field['#counter_maximum'] : undefined]
    .map(Number)
    .filter(limit => Number.isInteger(limit) && limit > 0)

  return limits.length ? Math.min(...limits) : undefined
}

// Show the count once a visitor has used most of the allowance.
export function showsCharacterCount(length: number, max: number | undefined): max is number {
  return max !== undefined && length >= max * 0.8
}

export function clampNumberToBounds(
  value: number,
  bounds: { min: number, max?: number },
): number {
  return bounds.max === undefined
    ? Math.max(bounds.min, value)
    : Math.min(bounds.max, Math.max(bounds.min, value))
}
