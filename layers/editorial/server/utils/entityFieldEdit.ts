import { createError, defineEventHandler, readBody, type H3Event } from 'h3'
import {
  createStirDrupalUpstreamError,
  getStirDrupalStatusCode,
  stirDrupalApiRequest,
} from '../../../foundation/server/utils/stirDrupalApi'
import { resolveDrupalCeConfig } from '../../../foundation/shared/utils/drupalCeConfig'
import { parseFormattedTextRouteTarget } from './formattedTextApi'

/** Drupal's 4xx message when it worded one for editors, else `fallback`. */
export function stirEditUpstreamError(error: unknown, fallback: string) {
  const status = getStirDrupalStatusCode(error) ?? 0
  const message = (error as { data?: { message?: unknown } } | null)?.data?.message

  return createStirDrupalUpstreamError(
    error,
    status >= 400 && status < 500 && typeof message === 'string' && message ? message : fallback,
  )
}

/**
 * Reads a POST body of `{ revisionId, items }`: a positive revision id and at
 * most 100 items, each checked by `parseItem`, or answers 400.
 */
export function parseItemsBody<Item>(raw: unknown, noun: string, parseItem: (item: Record<string, unknown>) => Item): { revisionId: number, items: Item[] } {
  const body = raw as { items?: unknown, revisionId?: unknown } | null
  const revisionId = body?.revisionId
  const items = body?.items

  if (!Number.isInteger(revisionId) || (revisionId as number) <= 0 || !Array.isArray(items) || items.length > 100) {
    throw createError({ statusCode: 400, statusMessage: `A list of ${noun} and a revision id are required.` })
  }

  return { revisionId: revisionId as number, items: items.map(item => parseItem((item ?? {}) as Record<string, unknown>)) }
}

/**
 * One entity field read with GET and replaced with POST through Stir Tools'
 * `/stir-layout-builder/entity/{type}/{id}/{field}/{suffix}`. Drupal words
 * its 4xx answers for editors (a changed page, an invalid value), so those
 * reach the editor as they are.
 */
export function defineEntityFieldEditHandler<Body>(options: {
  suffix: string
  noun: string
  parseBody: (body: unknown) => Body
}) {
  return defineEventHandler(async (event: H3Event) => {
    const method = event.method

    if (method !== 'GET' && method !== 'POST') {
      throw createError({ statusCode: 405, statusMessage: 'Method not allowed.' })
    }

    const target = parseFormattedTextRouteTarget(event.context.params)
    const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)
    const path = `${ceApiEndpoint}/stir-layout-builder/entity/${target.entityType}/${target.entityId}/${target.fieldName}/${options.suffix}`
    let body: Body | undefined

    if (method === 'POST') {
      assertStirSameOrigin(event)
      body = options.parseBody(await readBody(event))
    }

    try {
      return await stirDrupalApiRequest(event, path, {
        method,
        ...(body ? { body: body as Record<string, unknown>, enforceSameOrigin: false } : {}),
        forwardCookies: true,
      })
    }
    catch (error) {
      throw stirEditUpstreamError(error, `Unable to ${method === 'POST' ? 'save' : 'load'} the ${options.noun}.`)
    }
  })
}
