import { stirServerEnv } from './stirServerEnv'
import {
  appendResponseHeader,
  createError,
  getHeader,
  getRequestIP,
  removeResponseHeader,
  setResponseHeader,
  type H3Event,
} from 'h3'
import { recordStirCacheTags } from './stirCacheTags'
import { readStirDrupalMaintenanceMessage } from '../../shared/utils/drupalMaintenance'
import { resolveDrupalCeConfig } from '../../shared/utils/drupalCeConfig'
import { assertStirSameOrigin } from './stirRequestSecurity'

// Shared by focused server capabilities and the full Drupal CE platform.
const DEFAULT_DRUPAL_REQUEST_TIMEOUT_MS = 10_000
const PRIVATE_NO_STORE = 'private, no-store, max-age=0'
const DRUPAL_SESSION_COOKIE_NAME = /^S?SESS[A-Za-z0-9_-]{32}$/
const SAFE_CUSTOM_COOKIE_NAME = /^[A-Za-z0-9_-]{1,128}$/
const SAFE_UPSTREAM_STATUS_CODES = new Set([
  400,
  401,
  403,
  404,
  409,
  413,
  422,
  429,
])

export interface StirDrupalHeaderOptions {
  apiKey?: string
  clientIp?: string
  cookie?: string
  csrfToken?: string
}

export type StirDrupalRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  /** A `ReadableStream` is passed on unread, such as an upload. */
  body?: FormData | Record<string, unknown> | ReadableStream<Uint8Array>
  query?: Record<string, unknown>
  /** Extra request headers; the API key, cookie and CSRF token win. */
  headers?: Record<string, string>
  enforceSameOrigin?: boolean
  forwardClientIp?: boolean
  forwardCookies?: boolean
  forwardSetCookies?: boolean
  /** Return a 4xx or 5xx answer instead of throwing, for the caller to read. */
  ignoreResponseError?: boolean
  /** `stream` passes a file's body on unread, such as a PDF. */
  responseType?: 'stream'
  /** Longer than the configured Drupal timeout, for slow work such as an upload. */
  timeoutMs?: number
}

const FORWARDED_CACHE_HEADERS = ['cache-control', 'etag', 'last-modified'] as const

/** Passes Drupal's own cache headers on, for an answer a cache may keep. */
export const forwardStirDrupalCacheHeaders = (
  event: H3Event,
  headers: Headers,
): void => {
  for (const header of FORWARDED_CACHE_HEADERS) {
    const value = headers.get(header)

    if (value) setResponseHeader(event, header, value)
  }
}

export const normalizePositiveInteger = (
  value: unknown,
  fallback: number,
): number => {
  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

const stringList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []

  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map(entry => entry.trim())
    .filter(entry => SAFE_CUSTOM_COOKIE_NAME.test(entry))
}

export const getStirDrupalSessionCookieNames = (
  runtimeConfig?: ReturnType<typeof useRuntimeConfig>,
): string[] => {
  try {
    const config = runtimeConfig || useRuntimeConfig()

    return stringList(
      config.drupalSessionCookieNames,
    )
  } catch {
    return []
  }
}

export const isStirDrupalSessionCookieName = (
  name: string,
  configuredNames: readonly string[] = [],
): boolean =>
  DRUPAL_SESSION_COOKIE_NAME.test(name) || configuredNames.includes(name)

export const filterStirDrupalSessionCookies = (
  cookieHeader: string,
  configuredNames: readonly string[] = [],
): string | undefined => {
  const sessionCookies = cookieHeader
    .split(';')
    .map(cookie => cookie.trim())
    .filter(Boolean)
    .filter((cookie) => {
      const separatorIndex = cookie.indexOf('=')
      const name = separatorIndex >= 0
        ? cookie.slice(0, separatorIndex).trim()
        : cookie

      return isStirDrupalSessionCookieName(name, configuredNames)
    })

  return sessionCookies.length > 0 ? sessionCookies.join('; ') : undefined
}

export function buildStirDrupalHeaders(
  options: StirDrupalHeaderOptions = {},
): Record<string, string> {
  const headers: Record<string, string> = {}

  if (typeof options.cookie === 'string' && options.cookie.trim()) {
    headers.cookie = options.cookie
  }

  if (typeof options.apiKey === 'string' && options.apiKey.trim()) {
    headers['x-api-key'] = options.apiKey
  }

  if (typeof options.clientIp === 'string' && options.clientIp.trim()) {
    // Both headers carry the same single address, so Drupal's nginx finds the
    // visitor whichever real-IP header it is configured to read.
    headers['x-forwarded-for'] = options.clientIp
    headers['x-real-ip'] = options.clientIp
  }

  if (typeof options.csrfToken === 'string' && options.csrfToken.trim()) {
    headers['x-csrf-token'] = options.csrfToken
  }

  return headers
}

const FIRST_ATTEMPT_TIMEOUT_MS = 3_000

const isStirTimeoutError = (error: unknown): boolean => {
  const candidate = error as { name?: unknown, cause?: { name?: unknown } } | null

  return candidate?.name === 'TimeoutError' || candidate?.cause?.name === 'TimeoutError'
}

/**
 * Sends one request to Drupal within `requestTimeoutMs`. A GET or HEAD with no
 * answer after 3 s (a stalled connection, which the CMS never sees) is sent
 * once more, on a fresh connection, within the same deadline. Any answer, a
 * maintenance 503 included, is returned or thrown as it is.
 */
export async function sendStirDrupalRequest<T>(
  request: { method: string, url: string, requestTimeoutMs: number, signal?: AbortSignal | null },
  send: (timeoutMs: number) => Promise<T>,
): Promise<T> {
  const { method, url, requestTimeoutMs, signal } = request
  const firstTimeoutMs = Math.min(FIRST_ATTEMPT_TIMEOUT_MS, requestTimeoutMs)

  if ((method !== 'GET' && method !== 'HEAD') || firstTimeoutMs >= requestTimeoutMs) {
    return await send(requestTimeoutMs)
  }

  const startedAt = Date.now()

  try {
    return await send(firstTimeoutMs)
  } catch (error) {
    if (!isStirTimeoutError(error) || signal?.aborted) throw error

    const { origin, pathname } = new URL(url)

    console.warn(`[stir] retrying ${method} ${origin}${pathname} after ${firstTimeoutMs} ms without an answer`)

    return await send(requestTimeoutMs - (Date.now() - startedAt))
  }
}

export function getStirDrupalApiConfig() {
  const config = useRuntimeConfig()
  const drupalCeConfig = resolveDrupalCeConfig(config.public)

  // One order for every server request to Drupal, the CE proxy included.
  // With several sites on one Drupal, this URL's host is what tells them apart.
  const baseUrl = drupalCeConfig.serverDrupalBaseUrl || drupalCeConfig.drupalBaseUrl
  const apiKey = stirServerEnv('DRUPAL_API_KEY', config.apiKey)
  const requestTimeoutMs = normalizePositiveInteger(
    config.drupalRequestTimeoutMs,
    DEFAULT_DRUPAL_REQUEST_TIMEOUT_MS,
  )

  if (!baseUrl) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Drupal API base URL is not configured',
    })
  }

  return {
    baseUrl,
    apiKey,
    requestTimeoutMs,
  }
}

export const getStirForwardedCookie = (
  event: H3Event,
): string | undefined => {
  const cookie = getHeader(event, 'cookie')

  return cookie
    ? filterStirDrupalSessionCookies(
        String(cookie),
        getStirDrupalSessionCookieNames(),
      )
    : undefined
}

const isIpv4 = (value: string): boolean => {
  const parts = value.split('.')

  return parts.length === 4 && parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false

    const octet = Number(part)

    return octet >= 0 && octet <= 255
  })
}

const isIpv6 = (value: string): boolean => {
  if (!value.includes(':') || !/^[0-9a-f:]+$/i.test(value)) return false

  const compressed = value.split('::')

  if (compressed.length > 2) return false

  const segments = compressed
    .flatMap(part => part.split(':'))
    .filter(Boolean)

  if (!segments.every(segment => /^[0-9a-f]{1,4}$/i.test(segment))) {
    return false
  }

  return compressed.length === 2 ? segments.length < 8 : segments.length === 8
}

const normalizeClientIp = (value: string | undefined): string | undefined => {
  const normalized = value?.trim().replace(/^::ffff:/, '')

  if (!normalized || normalized.length > 45) return undefined
  if (!isIpv4(normalized) && !isIpv6(normalized)) return undefined

  return normalized
}

/**
 * Returns the visitor's IP address as the server sees it.
 *
 * Behind a reverse proxy the socket address is the proxy itself, so with
 * `trustProxy` the address comes from the proxy's own headers:
 *
 * - `X-Real-IP`, which nginx sets from the address it saw, overwriting
 *   whatever the visitor sent; otherwise
 * - the last `X-Forwarded-For` entry, which the trusted proxy wrote or
 *   appended. The first entry is never used: a proxy that appends leaves it
 *   under the visitor's control.
 *
 * Without `trustProxy` the socket address is used, for a server that faces
 * visitors directly.
 */
export const getStirVisitorIp = (
  event: H3Event,
  trustProxy: boolean,
): string | undefined => {
  if (trustProxy) {
    const forwarded = getHeader(event, 'x-forwarded-for')
      ?.split(',')
      .map(entry => entry.trim())
      .filter(Boolean)

    return normalizeClientIp(getHeader(event, 'x-real-ip'))
      ?? normalizeClientIp(forwarded?.at(-1))
  }

  try {
    return normalizeClientIp(getRequestIP(event))
  } catch {
    return undefined
  }
}

export const getStirForwardedClientIp = (
  event: H3Event,
): string | undefined => {
  const config = useRuntimeConfig()
  const rawConfig = config.drupalClientIpForwarding
  const forwarding = rawConfig && typeof rawConfig === 'object'
    ? rawConfig as Record<string, unknown>
    : {}

  // On by default; only `false` (NUXT_DRUPAL_CLIENT_IP_FORWARDING_* at
  // runtime) turns either part off.
  if (forwarding.enabled === false) return undefined

  return getStirVisitorIp(event, forwarding.trustProxy !== false)
}

export const markStirPrivateResponse = (event: H3Event): void => {
  // A proxied upstream response overwrites this header, so the decision is
  // also kept on the event for the proxy to reapply.
  event.context.stirPrivateResponse = true
  setResponseHeader(event, 'Cache-Control', PRIVATE_NO_STORE)
}

/**
 * Marks a response publicly cacheable, unless this request is a signed-in one.
 *
 * A shared cache must never store a personalized response, so a request
 * carrying a Drupal session cookie or an Authorization header falls back to
 * private no-store. `vary` names the request headers the cache key depends
 * on, and defaults to the two this decision reads.
 *
 * The lifetime is Drupal's alone: the cache-tags plugin gives a public
 * response the shortest `s-maxage` of the Drupal responses it was built from
 * (docs/caching-contract.md). Nuxt never chooses one.
 */
export const markStirPublicResponse = (
  event: H3Event,
  options: { vary?: string[] } = {},
): void => {
  const vary = options.vary ?? ['Cookie', 'Authorization']

  if (vary.length > 0) {
    setResponseHeader(event, 'Vary', vary.join(', '))
  }

  if (getStirForwardedCookie(event) || getHeader(event, 'authorization')) {
    markStirPrivateResponse(event)
    return
  }

  setResponseHeader(event, 'Cache-Control', 'public')
}

export const captureStirDrupalApiError = (
  event: H3Event,
  error: unknown,
): void => {
  try {
    const capturedError = error instanceof Error
      ? error
      : new Error('Drupal upstream request failed')

    useNitroApp().captureError(capturedError, {
      event,
      tags: ['stir-drupal-api'],
    })
  } catch {
    // Error capture must never replace the original upstream failure.
  }
}

export const appendStirDrupalSetCookies = (
  event: H3Event,
  response: { headers: StirDrupalResponseHeaders },
) => {
  const setCookies = getStirDrupalSetCookies(response.headers)

  for (const setCookie of filterStirDrupalSetCookies(setCookies)) {
    appendResponseHeader(event, 'set-cookie', setCookie)
  }
}

interface StirDrupalResponseHeaders {
  get?: (name: string) => string | null
  getSetCookie?: () => string[]
}

export const getStirDrupalSetCookies = (
  headers: StirDrupalResponseHeaders,
): string[] => {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }

  const combinedHeader = headers.get?.('set-cookie')

  return combinedHeader ? splitStirSetCookieHeader(combinedHeader) : []
}

/**
 * Splits a combined Set-Cookie header without treating an Expires date comma
 * as a cookie boundary. This keeps the proxy compatible across H3 versions.
 */
export const splitStirSetCookieHeader = (header: string): string[] =>
  header
    .split(/,(?=\s*[!#$%&'*+\-.^_`|~0-9A-Za-z]+=)/)
    .map(cookie => cookie.trim())
    .filter(Boolean)

export const filterStirDrupalSetCookies = (
  setCookies: readonly string[],
  configuredNames: readonly string[] = getStirDrupalSessionCookieNames(),
): string[] => {
  return setCookies.filter((setCookie) => {
    const separatorIndex = setCookie.indexOf('=')

    if (separatorIndex <= 0) return false

    const cookieName = setCookie.slice(0, separatorIndex).trim()

    return isStirDrupalSessionCookieName(cookieName, configuredNames)
  })
}

export const replaceStirDrupalSetCookies = (
  event: H3Event,
  response: { headers: StirDrupalResponseHeaders },
): void => {
  const setCookies = getStirDrupalSetCookies(response.headers)

  if (setCookies.length === 0) return

  removeResponseHeader(event, 'set-cookie')

  for (const setCookie of filterStirDrupalSetCookies(setCookies)) {
    appendResponseHeader(event, 'set-cookie', setCookie)
  }
}

export const extractStirDrupalErrorDetail = (error: unknown): string => {
  if (!error || typeof error !== 'object' || !('data' in error)) {
    return ''
  }

  const data = (error as { data?: unknown }).data

  if (!data || typeof data !== 'object') {
    return ''
  }

  // Only Stir's `error` field is written for users. Drupal's own error body,
  // `{"message": ...}`, can name permissions, tokens or internal failures.
  const dataRecord = data as Record<string, unknown>
  const primary = typeof dataRecord.error === 'string' ? dataRecord.error : ''

  const fieldErrors =
    typeof dataRecord.errors === 'object' && dataRecord.errors !== null
      ? Object.entries(dataRecord.errors as Record<string, unknown>)
          .map(([key, value]) =>
            typeof value === 'string' && value.trim().length > 0
              ? `${key}: ${value}`
              : '',
          )
          .filter((entry) => entry.length > 0)
      : []

  if (primary && fieldErrors.length > 0) {
    return `${primary} ${fieldErrors.join(' | ')}`
  }

  if (fieldErrors.length > 0) {
    return fieldErrors.join(' | ')
  }

  return primary
}

/**
 * Reads the machine-readable `code` from a Drupal error body, such as
 * `verification_required`. Only a short snake_case identifier passes, so
 * nothing free-form from the upstream body reaches the client this way.
 */
const extractStirDrupalErrorCode = (error: unknown): string => {
  const data = error && typeof error === 'object'
    ? (error as { data?: unknown }).data
    : undefined
  const code = data && typeof data === 'object'
    ? (data as Record<string, unknown>).code
    : undefined

  return typeof code === 'string' && /^[a-z][a-z0-9_]{0,63}$/.test(code)
    ? code
    : ''
}

export const getStirDrupalStatusCode = (error: unknown): number | undefined => {
  if (!error || typeof error !== 'object') return undefined

  const { statusCode, status } = error as { statusCode?: unknown; status?: unknown }
  const code = statusCode ?? status

  return typeof code === 'number' ? code : undefined
}

/**
 * A 503 from Drupal is its Maintenance mode. The error carries Drupal's
 * message as `data.maintenanceMessage` for the error page.
 */
const createStirDrupalMaintenanceError = (error: unknown) => {
  const message = readStirDrupalMaintenanceMessage((error as { data?: unknown }).data)

  return createError({
    statusCode: 503,
    statusMessage: 'Service Unavailable',
    ...(message ? { data: { maintenanceMessage: message } } : {}),
    cause: error,
  })
}

/**
 * The error a Nuxt server route returns for a failed Drupal request: client
 * errors keep their status, Drupal's Maintenance mode stays a 503 with its
 * message, and anything else is a 502. Upstream bodies are never forwarded.
 */
export const createStirDrupalUpstreamError = (
  error: unknown,
  statusMessage: string,
) => {
  const statusCode = getStirDrupalStatusCode(error)

  if (statusCode === 503) return createStirDrupalMaintenanceError(error)

  return createError({
    statusCode: statusCode !== undefined && statusCode >= 400 && statusCode < 500
      ? statusCode
      : 502,
    statusMessage,
    cause: error,
  })
}

export const throwStirDrupalApiError = (
  error: unknown,
  fallbackMessage = 'Request failed',
  fallbackStatusCode = 500,
): never => {
  const upstreamStatusCode = getStirDrupalStatusCode(error)

  if (upstreamStatusCode === 503) throw createStirDrupalMaintenanceError(error)

  const safeUpstreamError = upstreamStatusCode !== undefined &&
    SAFE_UPSTREAM_STATUS_CODES.has(upstreamStatusCode)
  const statusCode = upstreamStatusCode !== undefined
    ? safeUpstreamError
      ? upstreamStatusCode
      : 502
    : SAFE_UPSTREAM_STATUS_CODES.has(fallbackStatusCode)
      ? fallbackStatusCode
      : 502

  const upstreamDetail = safeUpstreamError
    ? extractStirDrupalErrorDetail(error).trim()
    : ''
  const upstreamCode = safeUpstreamError
    ? extractStirDrupalErrorCode(error)
    : ''

  throw createError({
    statusCode,
    statusMessage: upstreamDetail || fallbackMessage,
    ...(upstreamCode ? { data: { code: upstreamCode } } : {}),
    cause: error,
  })
}

export const assertStirDrupalResponseNotRedirect = (
  response: { status?: number },
): void => {
  if (
    typeof response.status === 'number'
    && response.status >= 300
    && response.status < 400
  ) {
    throw createError({
      statusCode: 502,
      statusMessage: 'Drupal upstream redirect was rejected',
    })
  }
}

export async function fetchStirDrupalCsrfToken(
  event: H3Event,
): Promise<string> {
  const response = await stirDrupalApiFetch<string>(event, '/session/token', {
    method: 'GET',
    forwardCookies: true,
  })

  return response._data as string
}

/**
 * One request to Drupal from a Nuxt server route, with the API key, the
 * visitor's Drupal session (`forwardCookies`) and, for a signed-in mutation,
 * Drupal's CSRF token. A redirect is refused and the answer's cache tags are
 * recorded. Returns the whole response; stirDrupalApiRequest() returns its
 * body.
 */
export async function stirDrupalApiFetch<T>(
  event: H3Event,
  path: string,
  options: StirDrupalRequestOptions = {},
) {
  const method = options.method || 'POST'
  const isMutation = method !== 'GET'

  if (isMutation && options.enforceSameOrigin !== false) {
    assertStirSameOrigin(event)
  }

  const config = getStirDrupalApiConfig()
  const { baseUrl, apiKey } = config
  const requestTimeoutMs = Math.max(config.requestTimeoutMs, options.timeoutMs ?? 0)
  const cookie = options.forwardCookies
    ? getStirForwardedCookie(event)
    : undefined
  const clientIp = options.forwardClientIp
    ? getStirForwardedClientIp(event)
    : undefined
  const csrfToken = cookie && isMutation
    ? await fetchStirDrupalCsrfToken(event)
    : undefined

  if (cookie || isMutation) {
    markStirPrivateResponse(event)
  }

  const url = `${baseUrl}${path}`
  const response = await sendStirDrupalRequest({ method, url, requestTimeoutMs }, timeout =>
    $fetch.raw<T>(url, {
      method,
      body: options.body,
      query: options.query,
      headers: {
        ...options.headers,
        ...buildStirDrupalHeaders({
          apiKey,
          clientIp,
          cookie,
          csrfToken,
        }),
      },
      redirect: 'manual',
      ignoreResponseError: options.ignoreResponseError,
      responseType: options.responseType,
      retry: false,
      timeout,
    }))

  assertStirDrupalResponseNotRedirect(response)
  recordStirCacheTags(event, response.headers)

  if (options.forwardSetCookies) {
    appendStirDrupalSetCookies(event, response)
  }

  return response
}

export async function stirDrupalApiRequest<T>(
  event: H3Event,
  path: string,
  options: StirDrupalRequestOptions = {},
): Promise<T> {
  return (await stirDrupalApiFetch<T>(event, path, options))._data as T
}
