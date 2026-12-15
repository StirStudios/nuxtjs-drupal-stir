import {
  WORKSPACE_PREVIEW_INACTIVE,
  type WorkspacePreviewState,
} from '../../../core/shared/types/workspacePreview'

/** Whether the visitor sees an upcoming update instead of Live. */
export function useWorkspacePreview() {
  return useFetch<WorkspacePreviewState>('/api/workspace-preview', {
    key: 'stir-workspace-preview',
    default: () => WORKSPACE_PREVIEW_INACTIVE,
  })
}
