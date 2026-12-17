import { appendResponseHeader } from 'h3'
import type { pageFetchOptions } from '../utils/pageRequest'
import type { StirDrupalPage } from '../types/DrupalPage'

export type DrupalMessage = { type: 'error' | 'success', message: string }


type FetchPageOptions = {
  query?: Record<string, unknown>
  getCachedData?: ReturnType<typeof pageFetchOptions>['getCachedData']
}

const PROXY_BASE = '/api/drupal-ce'
// The server renders one page per request, so its payload entry has one key;
// the browser re-keys it by URL while hydrating. A CDN may serve one cached
// render for several visitor URLs, so the server cannot key by its own URL.
const SERVER_KEY = 'page:ssr'

const emptyPage = (): StirDrupalPage => ({
  breadcrumbs: [],
  content: {},
  content_format: 'json',
  local_tasks: { primary: [], secondary: [] },
  messages: [],
  metatags: { meta: [], link: [], jsonld: [] },
  page_layout: 'default',
  title: '',
})

// A failed page fetch on the server, kept for the rest of the request: the
// layout middleware, the page and the middleware's second run while Nuxt
// renders the error each ask for the same page, and Drupal's answer does not
// change within one request. Keyed by the request, not the Nuxt app: the
// error render runs in a fresh app.
const serverPageErrors = new WeakMap<object, Map<string, unknown>>()

const withoutHash = (fullPath: string) => fullPath.split('#')[0] ?? fullPath
const clientKey = (fullPath: string) => `page:${withoutHash(fullPath)}`

/**
 * Drupal page fetching and the current-page state shared UI reads.
 *
 * getPage() follows Nuxt's shared route (useRoute() outside a page), which
 * moves when the destination is on screen, so the header, breadcrumbs, hero and
 * regions change with the page: never ahead of it, after it, or blank. Routes
 * Drupal does not render keep the last Drupal page. The page's own fetchPage()
 * ref is available at once.
 */
export function useDrupalPage() {
  const nuxtApp = useNuxtApp()
  const currentKey = useState('stir-page-current-key', () => '')
  const shownError = useError()
  const messages = useState<DrupalMessage[]>('stir-page-messages', () => [])

  // Route middleware runs before the router moves, for the page being opened.
  const openingPath = () => {
    const target = nuxtApp._middlewareTo as { fullPath: string } | undefined

    return withoutHash((target ?? nuxtApp.$router.currentRoute.value).fullPath)
  }

  const routeKey = () => {
    if (import.meta.server) return SERVER_KEY

    const key = clientKey(openingPath())

    const serverPage = nuxtApp.payload.data[SERVER_KEY]

    if (serverPage) {
      nuxtApp.payload.data[key] = serverPage
      Reflect.deleteProperty(nuxtApp.payload.data, SERVER_KEY)
    }

    return key
  }

  const followRoute = () => {
    if (import.meta.server || nuxtApp._stirPageFollowsRoute) return
    nuxtApp._stirPageFollowsRoute = true
    routeKey()

    // Detached: the first caller is often a layout, which may unmount.
    effectScope(true).run(() => {
      watch(() => {
        const key = clientKey(nuxtApp._route.fullPath)
        const page = nuxtApp.payload.data[key] as StirDrupalPage | undefined

        return page && !page.redirect ? key : undefined
      }, (key) => {
        if (key) currentKey.value = key
      }, { flush: 'sync', immediate: true })
    })
  }

  const queueMessages = (raw: StirDrupalPage['messages']) => {
    if (import.meta.server || !raw || Array.isArray(raw)) return

    messages.value.push(
      ...(raw.error ?? []).map(message => ({ type: 'error' as const, message })),
      ...(raw.success ?? []).map(message => ({ type: 'success' as const, message })),
    )
  }

  // Read now: the response callback runs outside the Nuxt context.
  const allowedHeaders = import.meta.server
    ? useRuntimeConfig().drupalCe?.passThroughHeaders ?? []
    : []

  const passThroughHeaders = (headers: Headers) => {
    const event = nuxtApp.ssrContext?.event

    if (!event) return
    for (const name of allowedHeaders) {
      const values = name === 'set-cookie' ? headers.getSetCookie() : [headers.get(name)]

      for (const value of values) {
        if (value) appendResponseHeader(event, name, value)
      }
    }
  }

  async function fetchPage(
    path: string,
    options: FetchPageOptions = {},
    onError: (error: { value: unknown }) => never | void = defaultPageError,
  ): Promise<Ref<StirDrupalPage>> {
    followRoute()

    const requestPath = import.meta.client ? openingPath() : ''
    const key = routeKey()
    const failedKey = `${key}:${path}`
    const requestEvent = import.meta.server ? nuxtApp.ssrContext?.event : undefined
    const serverErrors = requestEvent ? serverPageErrors.get(requestEvent) : undefined

    if (serverErrors?.has(failedKey)) {
      onError({ value: serverErrors.get(failedKey) })

      return ref({ ...emptyPage(), key })
    }

    const { data, error } = await useFetch<StirDrupalPage>(path, {
      key,
      baseURL: PROXY_BASE,
      query: options.query,
      credentials: 'include',
      headers: import.meta.server ? useRequestHeaders(['cookie']) : undefined,
      // The proxy's answer stands: a 5xx from the CMS is not asked for twice.
      retryStatusCodes: [],
      // Nuxt types getCachedData with its own app type; pageRequest narrows it.
      ...(options.getCachedData ? { getCachedData: options.getCachedData as never } : {}),
      onResponse: import.meta.server ? ({ response }) => passThroughHeaders(response.headers) : undefined,
    })
    let page = data as Ref<StirDrupalPage>

    // Another page or an error took over while this one waited: leave it alone.
    if (import.meta.client && (shownError.value || requestPath !== openingPath())) {
      if (page.value) page.value.key = key

      return page.value ? page : ref(emptyPage())
    }

    queueMessages(page.value?.messages)

    const redirect = page.value?.redirect

    if (redirect) {
      await nuxtApp.runWithContext(() => navigateTo(redirect.url, {
        external: redirect.external,
        redirectCode: redirect.statusCode,
        replace: true,
      }))

      return ref({ ...emptyPage(), key })
    }

    if (error.value) {
      if (requestEvent) {
        if (!serverPageErrors.has(requestEvent)) serverPageErrors.set(requestEvent, new Map())
        serverPageErrors.get(requestEvent)!.set(failedKey, error.value)
      }
      onError({ value: error.value })
      page = ref(emptyPage())
    }
    else if (!page.value) {
      page.value = emptyPage()
    }

    page.value.key = key
    if (import.meta.server) currentKey.value = key

    return page
  }

  function getPage() {
    followRoute()

    return computed(() =>
      nuxtApp.payload.data[currentKey.value] as StirDrupalPage | undefined ?? emptyPage())
  }

  return {
    fetchPage,
    getPage,
    getMessages: () => messages,
  }
}

function defaultPageError(error: { value: unknown }): never {
  const value = error.value as { statusCode?: number, message?: string }

  throw createError({
    statusCode: value?.statusCode ?? 500,
    statusMessage: value?.message,
    fatal: true,
  })
}

declare module '#app' {
  interface NuxtApp {
    _stirPageFollowsRoute?: boolean
  }
}
