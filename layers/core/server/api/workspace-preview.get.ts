import { defineEventHandler } from 'h3'
import {
  getStirForwardedCookie,
  stirDrupalApiRequest,
} from '../../../foundation/server/utils/stirDrupalApi'
import {
  WORKSPACE_PREVIEW_INACTIVE,
  type WorkspacePreviewState,
} from '../../shared/types/workspacePreview'

// Whether the visitor sees an upcoming update instead of Live. Only a
// visitor with a Drupal session can (a review link or an editor starts one),
// so everyone else is answered here without asking Drupal. Sites without
// stir_workspaces answer 404, read as Live.
export default defineEventHandler(async (event): Promise<WorkspacePreviewState> => {
  if (!getStirForwardedCookie(event)) {
    return WORKSPACE_PREVIEW_INACTIVE
  }
  try {
    return await stirDrupalApiRequest<WorkspacePreviewState>(
      event,
      '/api/workspace-preview?_format=json',
      { method: 'GET', forwardCookies: true },
    )
  }
  catch {
    return WORKSPACE_PREVIEW_INACTIVE
  }
})
