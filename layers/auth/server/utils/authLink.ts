const toInteger = (value: unknown): number =>
  typeof value === 'number' ? value : Number.parseInt(String(value ?? '0'), 10)

/** The account and time an emailed verification or password link names. */
export const readAuthLink = (
  body: { uid?: unknown, timestamp?: unknown } | null | undefined,
) => ({
  uid: toInteger(body?.uid),
  timestamp: toInteger(body?.timestamp),
})
