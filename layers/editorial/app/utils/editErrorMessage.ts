/** The message a failed edit request shows: Drupal's own wording when it sent one. */
export function editErrorMessage(cause: unknown, fallback: string): string {
  const { data, statusMessage } = (cause ?? {}) as { data?: { message?: unknown }, statusMessage?: unknown }

  if (typeof data?.message === 'string' && data.message) return data.message
  if (typeof statusMessage === 'string' && statusMessage) return statusMessage

  return cause instanceof Error && cause.message ? cause.message : fallback
}
