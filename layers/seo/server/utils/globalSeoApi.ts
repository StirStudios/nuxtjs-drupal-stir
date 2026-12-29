import type {
  GlobalSeoAttributes,
  GlobalSeoProducerPayload,
  GlobalSeoResponse,
} from '../../shared/types/globalSeo'
import { resolveDrupalCeConfig } from '../../../foundation/shared/utils/drupalCeConfig'
import { captureStirDrupalApiError, stirDrupalApiRequest } from '../../../foundation/server/utils/stirDrupalApi'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function contractError(path: string): TypeError {
  return new TypeError(`Invalid Drupal global SEO contract at ${path}`)
}

function parseAttributes(value: unknown, path: string): GlobalSeoAttributes {
  if (!isRecord(value) || Object.keys(value).length === 0) {
    throw contractError(path)
  }

  for (const [key, attribute] of Object.entries(value)) {
    if (typeof attribute !== 'string') throw contractError(`${path}.${key}`)
  }

  return value as GlobalSeoAttributes
}

function parseAttributeList(value: unknown, path: string): GlobalSeoAttributes[] {
  if (!Array.isArray(value)) throw contractError(path)

  return value.map((item, index) => parseAttributes(item, `${path}.${index}`))
}

export function parseGlobalSeoResponse(value: unknown): GlobalSeoProducerPayload {
  if (!isRecord(value)) throw contractError('root')
  if (typeof value.lang !== 'string' || !value.lang) throw contractError('lang')

  return {
    lang: value.lang,
    meta: parseAttributeList(value.meta, 'meta'),
    link: parseAttributeList(value.link, 'link'),
  }
}

export async function fetchGlobalSeo(
  event: Parameters<typeof stirDrupalApiRequest>[0],
): Promise<GlobalSeoResponse> {
  try {
    const response = await stirDrupalApiRequest<unknown>(event, '/api/seo/global', {
      method: 'GET',
    })

    return parseGlobalSeoResponse(response)
  }
  catch (error) {
    captureStirDrupalApiError(event, error)

    return {
      meta: [],
      link: [],
    }
  }
}

/**
 * The site's icon from Drupal's global head links, for /favicon.ico: the
 * first .ico icon, else the first icon of any type. Only a site path or an
 * http(s) URL is returned, so the redirect never leaves for another scheme.
 */
export function globalSeoIconHref(link: GlobalSeoAttributes[]): string | null {
  const icons = link
    .filter(attributes => attributes.rel?.split(/\s+/).includes('icon'))
    .map(attributes => attributes.href?.trim() ?? '')
    .filter(href => /^(?:\/(?!\/)|https?:\/\/)/i.test(href))

  return icons.find(href => /\.ico(?:[?#]|$)/i.test(href)) ?? icons[0] ?? null
}

function linkList(value: unknown): GlobalSeoAttributes[] {
  return Array.isArray(value)
    ? value.filter((item): item is GlobalSeoAttributes => isRecord(item))
    : []
}

/**
 * The site's icon for /favicon.ico, from the homepage's Metatag links: the
 * same icons the page head shows, with or without stir_seo. Sent without the
 * visitor's cookies, as the answer is cached publicly. A CMS failure throws,
 * so it is never cached as "no icon".
 */
export async function fetchSiteIconHref(
  event: Parameters<typeof stirDrupalApiRequest>[0],
): Promise<string | null> {
  const { ceApiEndpoint } = resolveDrupalCeConfig(useRuntimeConfig(event).public)
  const page = await stirDrupalApiRequest<unknown>(event, `${ceApiEndpoint}/`, { method: 'GET' })
  const metatags = isRecord(page) ? page.metatags : undefined

  return globalSeoIconHref(linkList(isRecord(metatags) ? metatags.link : undefined))
}
