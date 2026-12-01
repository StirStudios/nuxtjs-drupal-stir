// Stir Tools contract `workspace.preview` (stir_workspaces): whether the
// visitor sees an upcoming update (a Drupal workspace) instead of Live.
export type WorkspacePreviewState =
  | { active: false }
  | {
    active: true
    // preview: followed a review link; editing: an editor in the workspace.
    mode: 'preview' | 'editing'
    label: string
    // Unix time it goes live; 0 when not scheduled.
    publishOn: number
    // Unix time the review link expires; 0 for editors.
    expires: number
  }

export const WORKSPACE_PREVIEW_INACTIVE: WorkspacePreviewState = { active: false }
