import { defineEventHandler } from 'h3'
import {
  createStirDrupalUpstreamError,
  stirDrupalApiRequest,
} from '../../../../foundation/server/utils/stirDrupalApi'
import type { WorkspacePreviewState } from '../../../shared/types/workspacePreview'

// Returns the visitor to Live: ends a review-link preview, or switches an
// editor out of the workspace.
export default defineEventHandler(async (event) => {
  try {
    return await stirDrupalApiRequest<WorkspacePreviewState>(
      event,
      '/api/workspace-preview/exit?_format=json',
      { method: 'POST', forwardCookies: true },
    )
  }
  catch (error) {
    throw createStirDrupalUpstreamError(error, 'Failed to return to the live site.')
  }
})
