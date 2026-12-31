import { createEditorUpstreamError } from './editorUpstreamError'

export function buildParagraphItemOrderPath(ceApiEndpoint: string, paragraphId: number): string {
  return `${ceApiEndpoint}/stir-layout-builder/paragraph/${paragraphId}/item-order`
}

export function createUpstreamParagraphItemOrderError(error: unknown, fallbackMessage: string) {
  return createEditorUpstreamError(error, fallbackMessage)
}
