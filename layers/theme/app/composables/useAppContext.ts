import type { MaybeRefOrGetter } from 'vue'
import type {
  AppContextBlock,
  AppContextPayload,
} from '../../../core/shared/types/appContext'

export type {
  AppContextBlock,
  AppContextFooterMenuItem,
  AppContextPayload,
  AppContextSiteInfo,
} from '../../../core/shared/types/appContext'

export type AppContextOptions = {
  immediate?: boolean
}

export type AppFooterContextPayload = Pick<
  AppContextPayload,
  'footer_menu' | 'site_info'
>

/** The cache key of a path's app context: its region blocks, footer menu and site info. */
export const appContextKey = (path: string) => `app-context:${path || '/'}`

export function useAppContext(options: AppContextOptions = {}) {
  const route = useRoute()
  const nuxtApp = useNuxtApp()
  const path = computed(() => route.path || '/')

  const context = useFetch<AppContextPayload>('/api/app-context', {
    dedupe: 'defer',
    immediate: options.immediate ?? true,
    key: computed(() => appContextKey(path.value)),
    query: computed(() => ({ path: path.value })),
  })

  // Every page asks for app context, so it is how a page Nuxt builds itself
  // (not a Drupal page) learns that Drupal is in Maintenance mode: the whole
  // page then shows the maintenance error, with Drupal's message.
  void context.then(() => {
    const error = context.error.value

    if (error?.statusCode !== 503) return
    // The route's error body carries Drupal's message as data.maintenanceMessage.
    const message = (error.data as { data?: { maintenanceMessage?: unknown } } | undefined)?.data?.maintenanceMessage

    nuxtApp.runWithContext(() => showError({
      statusCode: 503,
      statusMessage: 'Service Unavailable',
      data: typeof message === 'string' ? { maintenanceMessage: message } : undefined,
    }))
  })

  return context
}

function selectAppContext<T>(
  options: AppContextOptions,
  select: (payload: AppContextPayload) => T,
) {
  const context = useAppContext(options)
  const data = computed(() => context.data.value ? select(context.data.value) : undefined)
  const result = {
    data,
    pending: context.pending,
    error: context.error,
    status: context.status,
    execute: context.execute,
    refresh: context.refresh,
    clear: context.clear,
  }

  return Object.assign(context.then(() => result), result)
}

export function useAppFooterContext(options: AppContextOptions = {}) {
  return selectAppContext<AppFooterContextPayload>(options, payload => ({
    footer_menu: payload.footer_menu,
    site_info: payload.site_info,
  }))
}

export function useAppRegionBlocks(area: MaybeRefOrGetter<string>, options: AppContextOptions = {}) {
  // A response without blocks (a stale tab after a deploy) shows no blocks
  // rather than throwing once per region.
  return selectAppContext<AppContextBlock[]>(options, payload => payload.blocks?.[toValue(area)] ?? [])
}

/**
 * The link to a menu's Drupal form, for people who may change it. Only
 * editors ask for app context here, so visitors' pages make no extra request.
 */
export function useMenuEditLink(menu: 'main' | 'footer') {
  const { hasEditorialAccess } = usePageContext()
  const context = selectAppContext<string | undefined>({ immediate: false }, payload => payload.menu_edit_links?.[menu])

  if (import.meta.client) {
    watch(hasEditorialAccess, (editor) => {
      if (editor && context.status.value === 'idle') void context.execute()
    }, { immediate: true })
  }

  return { data: computed(() => hasEditorialAccess.value ? context.data.value : undefined) }
}
