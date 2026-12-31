import {
  createStirDrupalUpstreamError,
  getStirDrupalStatusCode,
} from '../../../foundation/server/utils/stirDrupalApi'

export function buildParagraphItemOrderPath(ceApiEndpoint: string, paragraphId: number): string {
  return `${ceApiEndpoint}/stir-layout-builder/paragraph/${paragraphId}/item-order`
}

// Drupal words its 400 and 409 answers for editors (a changed list, an
// unknown item), so those reach the panel as they are.
export function createUpstreamParagraphItemOrderError(error: unknown, fallbackMessage: string) {
  const status = getStirDrupalStatusCode(error)
  const message = (error as { data?: { message?: unknown } } | null)?.data?.message

  return createStirDrupalUpstreamError(
    error,
    (status === 400 || status === 409) && typeof message === 'string' && message
      ? message
      : fallbackMessage,
  )
}
