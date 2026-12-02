import {
  defineEventHandler,
  getRouterParam,
  sendRedirect,
  setResponseHeader,
} from 'h3'
import {
  appendStirDrupalSetCookies,
  buildStirDrupalHeaders,
  getStirDrupalApiConfig,
  getStirForwardedCookie,
} from '../../../../foundation/server/utils/stirDrupalApi'

// A review link for an upcoming update (stir_workspaces), on the public site.
// Drupal checks the link and starts the visitor's preview session; its cookie
// covers the site's domain, so the visitor then browses here in preview.
// Drupal's own redirect target is kept only when it is a path on this site.
export default defineEventHandler(async (event): Promise<void> => {
  const id = getRouterParam(event, 'id') ?? ''

  setResponseHeader(event, 'cache-control', 'private, no-store')

  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
    return sendRedirect(event, '/', 302)
  }

  const { baseUrl, requestTimeoutMs } = getStirDrupalApiConfig()
  const response: { headers: Headers } | null = await $fetch.raw(`${baseUrl}/workspace-preview/${id}`, {
    method: 'GET',
    headers: buildStirDrupalHeaders({ cookie: getStirForwardedCookie(event) }),
    redirect: 'manual',
    ignoreResponseError: true,
    retry: false,
    timeout: requestTimeoutMs,
  }).catch(() => null)

  if (!response) {
    return sendRedirect(event, '/', 302)
  }

  appendStirDrupalSetCookies(event, response)

  return sendRedirect(event, previewLandingPath(response.headers.get('location')), 302)
})

// The path to land on: Drupal's redirect when it is a path, otherwise home.
function previewLandingPath(location: string | null): string {
  if (!location) {
    return '/'
  }
  try {
    const url = new URL(location, 'http://drupal.invalid')
    const path = `${url.pathname}${url.search}`

    return path.startsWith('/') && !path.startsWith('//') ? path : '/'
  }
  catch {
    return '/'
  }
}
