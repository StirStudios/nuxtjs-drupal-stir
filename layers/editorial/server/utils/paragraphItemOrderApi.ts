import { createStirDrupalUpstreamError } from '../../../foundation/server/utils/stirDrupalApi'

export function buildParagraphItemOrderPath(ceApiEndpoint: string, paragraphId: number): string {
  return `${ceApiEndpoint}/stir-layout-builder/paragraph/${paragraphId}/item-order`
}

export function createUpstreamParagraphItemOrderError(error: unknown) {
  return createStirDrupalUpstreamError(error, 'Failed to update the item order.')
}
