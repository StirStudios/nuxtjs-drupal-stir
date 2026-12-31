import { createEditorUpstreamError } from './editorUpstreamError'

export function buildParagraphPresentationPath(
  ceApiEndpoint: string,
  paragraphId: number,
): string {
  return `${ceApiEndpoint}/stir-layout-builder/paragraph/${paragraphId}/presentation`
}

export function createUpstreamParagraphPresentationError(error: unknown) {
  return createEditorUpstreamError(error, 'Failed to update paragraph presentation settings.')
}
