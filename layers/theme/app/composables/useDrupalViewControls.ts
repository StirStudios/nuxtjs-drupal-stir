import { appendResponseHeader } from 'h3'
import { computed, inject, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import {
  buildDrupalViewControlQuery,
  omitDrupalViewSortDefaults,
  buildDrupalViewSearchParams,
  drupalViewManagedQueryKeys,
  isValidDrupalViewFilterValue,
  isValidDrupalViewSortByValue,
  isValidDrupalViewSortOrderValue,
  mapDrupalViewSortByOptions,
  mapDrupalViewSortOrderOptions,
  normalizeDrupalViewFilters,
  normalizeDrupalRandomOrder,
  normalizeDrupalViewPager,
  primaryDrupalViewSort,
} from '#stir/composables/useDrupalViewQuery'
import type { NormalizedViewFilter, ViewPager } from '#stir/composables/useDrupalViewQuery'
import {
  drupalViewLoadErrorMessage,
  isDrupalViewAbortError,
} from '#stir/composables/useDrupalViewErrors'
import {
  findDrupalViewNodeInResponse,
  getDrupalViewNodeProps,
  getDrupalViewNodeRows,
} from '#stir/composables/useDrupalViewNode'
import type { ExposedFilter, ExposedSort } from '#stir/types/View'
import {
  createDefaultDrupalViewState,
  createViewStateSnapshot,
  createViewStateStorageKey,
  defaultDrupalViewFilterValue,
  drupalViewActiveFilters,
  firstViewControlString,
  parseStoredViewState,
  sanitizeDrupalViewStoredFilters,
  sanitizeDrupalViewStoredSorts,
} from '#stir/utils/drupalViewState'
import type { ViewStateSnapshot } from '#stir/utils/drupalViewState'
import { resolveDrupalViewQueryNamespace, resolveLegacyDrupalViewQueryNamespace } from '#stir/utils/drupalViewQueryNamespace'

import { drupalViewQueryIdentityKey } from '#stir/utils/drupalViewContext'

interface UseDrupalViewControlsProps {
  randomOrder?: unknown

  id?: number | string
  uuid?: string
  paragraphId?: number | string
  paragraphUuid?: string
  viewId?: string
  displayId?: string
  parentUuid?: string
  queryNamespace?: string
  args?: unknown
  pager?: ViewPager | unknown
  exposedFilters?: ExposedFilter[] | unknown[]
  exposedSorts?: ExposedSort[] | unknown[]
  noResults?: string
}

type ViewPageFetcher = typeof $fetch

export function useDrupalViewControls(
  props: UseDrupalViewControlsProps,
  inheritedQueryNamespace?: MaybeRefOrGetter<string | undefined>,
) {
  const { $ceApi } = useStirDrupalCe()
  const requestEvent = import.meta.server ? useRequestEvent() : undefined
  const route = useRoute()
  const routeControls = useRouteListControls()

  const isLoading = ref(false)
  const loadError = ref('')
  const dynamicRows = ref<unknown[] | null>(null)
  const dynamicPager = ref<ViewPager | null>(null)
  const dynamicFilters = ref<ExposedFilter[] | null>(null)
  const dynamicSorts = ref<ExposedSort[] | null>(null)
  const dynamicNoResults = ref(props.noResults ?? '')
  const randomOrder = ref(normalizeDrupalRandomOrder(props.randomOrder))

  const filterValues = ref<Record<string, string | string[]>>({})
  const sortValues = ref<Record<string, string | string[]>>({})
  const currentPage = ref(0)
  const defaultViewState = ref<ViewStateSnapshot | null>(null)
  const refreshDebounceMs = 200
  let refreshTimer: ReturnType<typeof setTimeout> | null = null
  let activeRequestId = 0
  let activeAbortController: AbortController | null = null
  let suppressNextRouteRefresh = false
  // The Drupal query of the last page asked for. A pager link both reports
  // its page and navigates, so the route change that follows the request
  // must not ask again.
  let requestedQuery: string | null = null
  let initialViewResolved = false

  const legacyQueryNamespace = computed(() => resolveLegacyDrupalViewQueryNamespace({
    ...props,
    queryNamespace: props.queryNamespace?.trim()
      || toValue(inheritedQueryNamespace)?.trim(),
  }))

  const inheritedIdentity = inject(drupalViewQueryIdentityKey, undefined)
  const resolvedQueryNamespace = computed(() => {
    const parent = inheritedIdentity?.value

    return resolveDrupalViewQueryNamespace({
      ...parent,
      ...props,
      paragraphId: props.paragraphId ?? props.id ?? parent?.paragraphId ?? parent?.id,
      paragraphUuid: props.paragraphUuid ?? props.uuid ?? parent?.paragraphUuid ?? parent?.uuid,
      viewId: props.viewId || parent?.viewId,
      queryNamespace: props.queryNamespace?.trim()
        || parent?.queryNamespace?.trim()
        || (parent ? undefined : toValue(inheritedQueryNamespace)?.trim()),
    })
  })

  function viewStateStorageKeyFor(path = route.path): string {
    return createViewStateStorageKey({
      path,
      viewId: props.viewId,
      displayId: props.displayId,
      parentUuid: props.parentUuid,
      queryNamespace: resolvedQueryNamespace.value,
    })
  }

  function routeQueryValue(key: string): string | string[] | undefined {
    return routeControls.routeQueryValue(publicQueryKey(key))
      ?? routeControls.routeQueryValue(publicQueryKey(key, legacyQueryNamespace.value))
  }

  function publicQueryKey(key: string, namespace = resolvedQueryNamespace.value): string {
    return key.startsWith('stir_order_') ? key : namespace ? `${namespace}_${key}` : key
  }

  function publicQueryParams(
    query: Record<string, string | string[]>,
  ): Record<string, string | string[]> {
    return Object.fromEntries(
      Object.entries(omitDrupalViewSortDefaults(query, primarySort.value))
        .map(([key, value]) => [publicQueryKey(key), value]),
    )
  }

  const defaultNoResultsMessage = computed(
    () =>
      props.noResults ||
      String((props as Record<string, unknown>).no_results || ''),
  )

  const effectiveFilters = computed(
    () =>
      dynamicFilters.value ?? ((props.exposedFilters ?? []) as ExposedFilter[]),
  )
  const effectiveSorts = computed(
    () => dynamicSorts.value ?? ((props.exposedSorts ?? []) as ExposedSort[]),
  )
  const effectivePager = computed<ViewPager | null>(() => {
    if (dynamicPager.value) return dynamicPager.value

    return normalizeDrupalViewPager(props.pager)
  })

  const normalizedFilters = computed(() =>
    normalizeDrupalViewFilters(effectiveFilters.value),
  )
  const activeFilters = computed(() =>
    drupalViewActiveFilters(normalizedFilters.value, filterValues.value),
  )

  const primarySort = computed(() => primaryDrupalViewSort(effectiveSorts.value))
  const sortByOptions = computed(() => mapDrupalViewSortByOptions(primarySort.value))

  const sortOrderOptions = computed(() =>
    mapDrupalViewSortOrderOptions(primarySort.value),
  )

  const hasControls = computed(
    () => normalizedFilters.value.length > 0 || sortOrderOptions.value.length > 0,
  )

  watchEffect(() => {
    for (const filter of normalizedFilters.value) {
      if (filter.queryParamName in filterValues.value) continue

      const source = effectiveFilters.value.find(
        (item) => item.queryParamName === filter.queryParamName,
      )
      const submitted = source?.submittedValues ?? []
      const routeValue = routeQueryValue(filter.queryParamName)

      if (filter.multiple) {
        filterValues.value[filter.queryParamName] = Array.isArray(routeValue)
          ? routeValue
          : routeValue
            ? [routeValue]
            : submitted.map((value) => String(value))
      } else {
        filterValues.value[filter.queryParamName] = Array.isArray(routeValue)
          ? String(routeValue[0] ?? '')
          : String(routeValue ?? submitted[0] ?? '')
      }
    }
  })

  watchEffect(() => {
    const sort = primarySort.value

    if (!sort) return

    if (sort.queryParamSortBy && !(sort.queryParamSortBy in sortValues.value)) {
      sortValues.value[sort.queryParamSortBy] = routeValueForSortBy(sort)
    }

    if (
      sort.queryParamSortOrder &&
      !(sort.queryParamSortOrder in sortValues.value)
    ) {
      sortValues.value[sort.queryParamSortOrder] = routeValueForSortOrder(sort)
    }
  })

  watch(
    () => effectivePager.value?.current,
    (value) => {
      if (typeof value === 'number') {
        currentPage.value = routePageValue() ?? value
      }
    },
    { immediate: true },
  )

  function routePageValue(): number | null {
    const key = routeControls.routeQueryValue(publicQueryKey('page')) !== undefined
      ? publicQueryKey('page')
      : publicQueryKey('page', legacyQueryNamespace.value)

    return routeControls.routePageValue(key)
  }

  function snapshotCurrentViewState(page = currentPage.value): ViewStateSnapshot {
    return { ...createViewStateSnapshot(filterValues.value, sortValues.value, page), randomOrder: randomOrder.value ?? undefined }
  }

  function defaultViewStateSnapshot(): ViewStateSnapshot {
    return createDefaultDrupalViewState({
      filters: normalizedFilters.value,
      exposedFilters: effectiveFilters.value,
      sort: primarySort.value,
    })
  }

  function defaultValueForFilter(filter: { queryParamName: string, multiple?: boolean }, source?: ExposedFilter): string | string[] {
    return defaultDrupalViewFilterValue(filter, source)
  }

  function validFilterValue(filter: NormalizedViewFilter, value: string | string[]): boolean {
    return isValidDrupalViewFilterValue(filter, value)
  }

  function defaultSortByValue(sort: ExposedSort): string {
    return sort.defaultSortBy || sort.sortByValue || ''
  }

  function defaultSortOrderValue(sort: ExposedSort): string {
    return sort.defaultOrder || sort.submittedOrder || ''
  }

  function validSortByValue(sort: ExposedSort, value: string): boolean {
    return isValidDrupalViewSortByValue(value, sortByOptions.value)
  }

  function validSortOrderValue(sort: ExposedSort, value: string): boolean {
    return isValidDrupalViewSortOrderValue(sort, value, sortOrderOptions.value)
  }

  function routeValueForSortBy(sort: ExposedSort): string {
    const key = sort.queryParamSortBy
    const fallback = defaultSortByValue(sort)

    if (!key) return fallback

    const value = firstViewControlString(routeQueryValue(key))

    return validSortByValue(sort, value) ? value : fallback
  }

  function routeValueForSortOrder(sort: ExposedSort): string {
    const key = sort.queryParamSortOrder
    const fallback = defaultSortOrderValue(sort)

    if (!key) return fallback

    const value = firstViewControlString(routeQueryValue(key))

    return validSortOrderValue(sort, value) ? value : fallback
  }

  function sanitizeStoredSorts(
    sorts: ViewStateSnapshot['sorts'] | undefined,
  ): ViewStateSnapshot['sorts'] | null {
    return sanitizeDrupalViewStoredSorts({
      sorts,
      sort: primarySort.value,
      sortByOptions: sortByOptions.value,
      sortOrderOptions: sortOrderOptions.value,
    })
  }

  function sanitizeStoredFilters(
    filters: ViewStateSnapshot['filters'] | undefined,
  ): ViewStateSnapshot['filters'] | null {
    return sanitizeDrupalViewStoredFilters({
      filters,
      definitions: normalizedFilters.value,
      exposedFilters: effectiveFilters.value,
    })
  }

  function saveViewState(page = currentPage.value): void {
    if (!import.meta.client) return

    pruneStoredViewState(sessionStorage)
    sessionStorage.setItem(
      viewStateStorageKeyFor(),
      JSON.stringify(snapshotCurrentViewState(page)),
    )
  }

  function storedViewState(): ViewStateSnapshot | null {
    if (!import.meta.client) return null

    const stored = sessionStorage.getItem(viewStateStorageKeyFor())

    if (!stored) return null

    const data = parseStoredViewState(stored)

    if (!data) {
      sessionStorage.removeItem(viewStateStorageKeyFor())
      return null
    }

    return data
  }

  function applyStoredStateToControls(): number | null {
    const stored = storedViewState()

    if (!stored) return null

    const sanitizedFilters = sanitizeStoredFilters(stored.filters)
    const sanitizedSorts = sanitizeStoredSorts(stored.sorts)

    if (!sanitizedFilters || !sanitizedSorts) {
      if (import.meta.client) {
        sessionStorage.removeItem(viewStateStorageKeyFor())
      }

      return null
    }

    filterValues.value = {
      ...filterValues.value,
      ...sanitizedFilters,
    }
    sortValues.value = {
      ...sortValues.value,
      ...sanitizedSorts,
    }

    const storedOrder = normalizeDrupalRandomOrder(stored.randomOrder)

    if (storedOrder?.key === randomOrder.value?.key) randomOrder.value = storedOrder

    const page = typeof stored.page === 'number' && stored.page > 0
      ? stored.page
      : 0

    currentPage.value = page

    return page
  }

  function managedQueryKeys(): string[] {
    return [...drupalViewManagedQueryKeys(normalizedFilters.value, primarySort.value), ...(randomOrder.value ? [randomOrder.value.key] : [])]
      .flatMap(key => [publicQueryKey(key), publicQueryKey(key, legacyQueryNamespace.value)])
  }

  function syncUrlQuery(page: number): void {
    if (!import.meta.client) return

    suppressNextRouteRefresh = true

    const nextQuery = {
      ...routeControls.routeQueryExcluding(managedQueryKeys()),
      ...publicQueryParams(buildQueryParams(page)),
    }

    saveViewState(page)

    void routeControls.replaceRoute(nextQuery).finally(() => {
      suppressNextRouteRefresh = false
    })
  }

  function routeHasManagedQuery(fullPath = route.fullPath): boolean {
    return routeControls.routeHasQuery(managedQueryKeys(), fullPath)
  }

  function managedRouteQueryChanged(fullPath: string, oldFullPath: string): boolean {
    const queryParams = (path: string) => new URLSearchParams(
      path.split('?')[1]?.split('#')[0] || '',
    )
    const params = queryParams(fullPath)
    const oldParams = queryParams(oldFullPath)

    return managedQueryKeys().some((key) => {
      const values = params.getAll(key)
      const oldValues = oldParams.getAll(key)

      return values.length !== oldValues.length
        || values.some((value, index) => value !== oldValues[index])
    })
  }

  function routePathChanged(fullPath: string, oldFullPath: string): boolean {
    const pathname = (path: string) => path.split(/[?#]/)[0] || '/'

    return pathname(fullPath) !== pathname(oldFullPath)
  }

  function routeValueForFilter(filter: NormalizedViewFilter, source?: ExposedFilter): string | string[] {
    const routeValue = routeQueryValue(filter.queryParamName)
    const defaultValue = defaultValueForFilter(filter, source)
    let value: string | string[]

    if (filter.multiple) {
      if (Array.isArray(routeValue)) {
        value = routeValue
      } else if (routeValue) {
        value = [routeValue]
      } else {
        value = defaultValue
      }

      return validFilterValue(filter, value) ? value : defaultValue
    }

    value = Array.isArray(routeValue)
      ? String(routeValue[0] ?? '')
      : String(routeValue ?? defaultValue)

    return validFilterValue(filter, value) ? value : defaultValue
  }

  function applyRouteStateToControls(): number {
    for (const filter of normalizedFilters.value) {
      const source = effectiveFilters.value.find(
        (item) => item.queryParamName === filter.queryParamName,
      )

      filterValues.value[filter.queryParamName] = routeValueForFilter(filter, source)
    }

    const sort = primarySort.value

    if (sort?.queryParamSortBy) {
      sortValues.value[sort.queryParamSortBy] = routeValueForSortBy(sort)
    }

    if (sort?.queryParamSortOrder) {
      sortValues.value[sort.queryParamSortOrder] = routeValueForSortOrder(sort)
    }

    const page = routePageValue() ?? 0

    currentPage.value = page

    return page
  }

  function buildQueryParams(page: number): Record<string, string | string[]> {
    const query = buildDrupalViewControlQuery({
      filters: normalizedFilters.value,
      filterValues: filterValues.value,
      sort: primarySort.value,
      sortValues: sortValues.value,
      sortByOptions: sortByOptions.value,
      sortOrderOptions: sortOrderOptions.value,
      page,
    })
    const token = randomOrder.value

    if (token) {
      const routeToken = normalizeDrupalRandomOrder({ key: token.key, value: routeQueryValue(token.key) })

      query[token.key] = routeToken?.value ?? token.value
    }
    return query
  }

  function viewQueryString(page: number): string {
    return buildDrupalViewSearchParams(buildQueryParams(page)).toString()
  }

  function pageLink(page: number) {
    const pageIndex = Math.max(0, page - 1)

    return {
      path: route.path,
      query: {
        ...routeControls.routeQueryExcluding(managedQueryKeys()),
        ...publicQueryParams(buildQueryParams(pageIndex)),
      },
    }
  }

  async function requestViewPage(
    page: number,
    fetcher: ViewPageFetcher = $fetch,
    signal?: AbortSignal,
  ): Promise<unknown> {
    const query = buildQueryParams(page)
    const paragraphId = Number(props.paragraphId)

    if (Number.isInteger(paragraphId) && paragraphId > 0) {
      return fetcher(`/api/view/${paragraphId}`, { query, signal })
    }

    const params = buildDrupalViewSearchParams(query)
    const queryString = params.toString()
    const requestPath = `${route.path}${queryString ? `?${queryString}` : ''}`
    const api = $ceApi()

    // Server-rendered pages carry the Drupal cache tags of the view they show;
    // the internal /api/view request above is recorded by the server plugin.
    return api(requestPath, {
      signal,
      onResponse: ({ response }) => {
        const tags = response.headers.get('x-cache-tags')

        if (requestEvent && tags) appendResponseHeader(requestEvent, 'x-cache-tags', tags)
      },
    })
  }

  function applyViewPageResponse(pageResponse: unknown, page: number): void {
    const viewNode = findDrupalViewNodeInResponse(pageResponse, props)

    if (!viewNode) {
      dynamicRows.value = []
      dynamicPager.value = {
        current: page,
        totalPages: 1,
      }
      dynamicFilters.value = effectiveFilters.value
      dynamicSorts.value = effectiveSorts.value
      dynamicNoResults.value = defaultNoResultsMessage.value
      loadError.value = ''
      return
    }

    const viewNodeProps = getDrupalViewNodeProps(viewNode)

    randomOrder.value = normalizeDrupalRandomOrder(viewNodeProps.randomOrder) ?? randomOrder.value

    dynamicRows.value = getDrupalViewNodeRows(viewNode)
    dynamicPager.value = normalizeDrupalViewPager(viewNodeProps.pager) ?? {
      current: page,
      totalPages: 1,
    }
    dynamicFilters.value =
      (viewNodeProps.exposedFilters as ExposedFilter[]) ??
      effectiveFilters.value
    dynamicSorts.value =
      (viewNodeProps.exposedSorts as ExposedSort[]) ?? effectiveSorts.value
    dynamicNoResults.value = String(
      viewNodeProps.noResults ?? viewNodeProps.no_results ?? '',
    )

    currentPage.value = dynamicPager.value.current
    loadError.value = ''
  }

  async function resolveInitialView(): Promise<void> {
    const routePage = routePageValue()
    // Drupal renders the page with the View's defaults: it does not read the
    // namespaced control keys. A URL that carries this View's filters or sort
    // (a reload, a shared link, history) is resolved here, as a later page is.
    const pageKeys = new Set([publicQueryKey('page'), publicQueryKey('page', legacyQueryNamespace.value)])
    const hasRouteControls = managedQueryKeys().some(
      key => !pageKeys.has(key) && routeControls.routeQueryValue(key) !== undefined,
    )

    if (!hasRouteControls && (routePage === null || routePage < 1)) return

    const page = routePage !== null && routePage > 0 ? routePage : 0

    const queryString = viewQueryString(page)
    const key = `drupal-view:${resolvedQueryNamespace.value}:${route.path}:${queryString}`
    const requestFetch = useRequestFetch() as ViewPageFetcher
    const { data, error } = await useAsyncData(
      key,
      () => requestViewPage(page, requestFetch),
    )

    if (error.value) {
      loadError.value = drupalViewLoadErrorMessage(error.value)
      return
    }

    applyViewPageResponse(data.value, page)
    initialViewResolved = true
  }

  async function refreshView(page = currentPage.value) {
    if (!import.meta.client) return

    const requestId = ++activeRequestId

    requestedQuery = viewQueryString(page)
    activeAbortController?.abort()
    activeAbortController = new AbortController()

    isLoading.value = true
    loadError.value = ''
    dynamicNoResults.value = defaultNoResultsMessage.value

    try {
      const pageResponse = await requestViewPage(
        page,
        $fetch,
        activeAbortController.signal,
      )

      if (requestId !== activeRequestId) return
      applyViewPageResponse(pageResponse, page)
    } catch (error) {
      if (requestId !== activeRequestId) return

      if (isDrupalViewAbortError(error)) return

      loadError.value = drupalViewLoadErrorMessage(error)

      console.error('Failed to refresh Drupal view:', error)
    } finally {
      if (requestId === activeRequestId) {
        activeAbortController = null
        isLoading.value = false
      }
    }
  }

  function scheduleRefresh(page = currentPage.value) {
    if (refreshTimer) {
      clearTimeout(refreshTimer)
    }

    refreshTimer = setTimeout(() => {
      refreshTimer = null
      void refreshView(page)
    }, refreshDebounceMs)
  }

  function retryCurrentPage() {
    scheduleRefresh(currentPage.value)
  }

  function onFilterChange(payload: { key: string; value: string | string[] }) {
    filterValues.value[payload.key] = payload.value
    currentPage.value = 0
    saveViewState(0)
    syncUrlQuery(0)
    scheduleRefresh(0)
  }

  function onSortChange(payload: { key: string; value: string }) {
    sortValues.value[payload.key] = payload.value
    currentPage.value = 0
    saveViewState(0)
    syncUrlQuery(0)
    scheduleRefresh(0)
  }

  function onPageChange(value: number) {
    currentPage.value = value
    saveViewState(value)
    syncUrlQuery(value)
    void refreshView(value)
  }

  function captureDefaultViewState() {
    if (defaultViewState.value) return

    defaultViewState.value = defaultViewStateSnapshot()
  }

  function resetToDefaults(scope: { filters: boolean, sorts: boolean }) {
    const defaults = defaultViewState.value

    if (!defaults) return

    if (scope.filters) {
      filterValues.value = {
        ...defaults.filters,
      }
    }

    if (scope.sorts) {
      sortValues.value = {
        ...defaults.sorts,
      }
    }

    currentPage.value = 0
    saveViewState(0)
    syncUrlQuery(0)
    scheduleRefresh(0)
  }

  function resetControls() {
    resetToDefaults({ filters: true, sorts: true })
  }

  function resetFilters() {
    resetToDefaults({ filters: true, sorts: false })
  }

  function resetSort() {
    resetToDefaults({ filters: false, sorts: true })
  }

  function removeFilter(filter: { filterKey: string, value: string }) {
    const current = filterValues.value[filter.filterKey]
    const definition = normalizedFilters.value.find(
      (item) => item.queryParamName === filter.filterKey,
    )
    let value: string | string[] = ''

    if (Array.isArray(current)) {
      value = definition?.type === 'date_range'
        ? []
        : current.filter((item) => String(item) !== filter.value)
    }

    onFilterChange({ key: filter.filterKey, value })
  }

  watch(
    () => route.fullPath,
    (fullPath, oldFullPath) => {
      if (!import.meta.client || !oldFullPath || fullPath === oldFullPath) return

      if (suppressNextRouteRefresh) {
        suppressNextRouteRefresh = false
        return
      }

      if (routePathChanged(fullPath, oldFullPath)) return
      if (!managedRouteQueryChanged(fullPath, oldFullPath)) return

      const page = applyRouteStateToControls()

      if (viewQueryString(page) === requestedQuery) return

      void refreshView(page)
    },
  )

  onMounted(() => {
    captureDefaultViewState()

    if (routeHasManagedQuery()) {
      const page = applyRouteStateToControls()

      if (initialViewResolved) return

      void refreshView(page)
      return
    }

    const storedPage = applyStoredStateToControls()

    if (storedPage !== null && storedPage > 0) {
      void refreshView(storedPage)
    }
  })

  onBeforeUnmount(() => {
    saveViewState()
    activeAbortController?.abort()

    if (refreshTimer) {
      clearTimeout(refreshTimer)
      refreshTimer = null
    }
  })

  return {
    isLoading,
    loadError,
    dynamicRows,
    dynamicNoResults,
    filterValues,
    sortValues,
    currentPage,
    effectivePager,
    normalizedFilters,
    primarySort,
    sortByOptions,
    sortOrderOptions,
    hasControls,
    activeFilters,
    resolvedQueryNamespace,
    pageLink,
    resolveInitialView,
    refreshView,
    retryCurrentPage,
    onFilterChange,
    onSortChange,
    onPageChange,
    removeFilter,
    resetControls,
    resetFilters,
    resetSort,
  }
}
