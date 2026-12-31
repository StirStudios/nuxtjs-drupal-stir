import type { Component, HydrationStrategy, PropType, Ref, VNode } from 'vue'
import { defineAsyncComponent, defineComponent, Fragment, hydrateOnInteraction, hydrateOnVisible, provide } from 'vue'
import { mediaEditScopeKey, normalizeMediaEditTarget } from '../utils/mediaEditTarget'
import type { UseFetchOptions } from '#app'
import type { DrupalMenuTreeItem } from '../utils/navigation'
import { NuxtErrorBoundary } from '#components'
import { resolveDrupalCeConfig } from '../../../foundation/shared/utils/drupalCeConfig'

/** A Drupal Custom Elements node in the explicit format Stir Tools sends. */
export type DrupalElementContent =
  | string
  | null
  | undefined
  | DrupalElementContent[]
  | {
      element?: string
      props?: Record<string, unknown> | unknown[]
      slots?: Record<string, DrupalElementContent>
    }

type DrupalMetatags = {
  meta?: Record<string, unknown>[]
  link?: Record<string, unknown>[]
  jsonld?: unknown
}
type DrupalPageHead = { title?: string, metatags?: DrupalMetatags }

const CE_PROXY = '/api/drupal-ce'

const MENU_PROXY = '/api/menu'

const pascalCase = (name: string) =>
  name.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('')

const isComponent = (value: unknown): value is Component =>
  typeof value === 'object' && value !== null && Boolean((value as { name?: unknown }).name)

/**
 * Renders Drupal custom elements as the layer's components, fetches menus and
 * Drupal API data through the layer's proxy, and applies Drupal metatags.
 *
 * `paragraph-hero` renders `ParagraphHero`. Without an exact component, the
 * name loses trailing segments until a `<Prefix>Default` matches
 * (`paragraph-carousel-item` → `ParagraphCarouselDefault` → `ParagraphDefault`).
 */
export function useDrupalElements() {
  const nuxtApp = useNuxtApp()
  const { menuEndpoint } = resolveDrupalCeConfig(useRuntimeConfig().public)

  function resolveCustomElement(element: string): Component | null {
    const exact = nuxtApp.vueApp.component(pascalCase(element))

    if (isComponent(exact)) return exact

    let name = element

    while (name) {
      const fallback = nuxtApp.vueApp.component(`${pascalCase(name)}Default`)

      if (isComponent(fallback)) return fallback

      const shorter = name.replace(/-?[^-]+$/, '')

      if (shorter === name) break
      name = shorter
    }

    const registered = resolveComponent(element)

    return isComponent(registered) ? registered : null
  }

  type Rendered = VNode | null | Rendered[]

  function renderCustomElementsToVNodes(
    content: DrupalElementContent,
    inBoundary = false,
    editTarget?: unknown,
    inTeaser = false,
  ): Rendered {
    if (content == null) return null
    if (typeof content === 'string') {
      const markup = resolveCustomElement('drupal-markup')

      if (!markup) return h('div', content)

      return h(markup, editTarget ? { content, editTarget } : { content })
    }
    if (Array.isArray(content)) {
      return content.map(item => renderCustomElementsToVNodes(item, inBoundary, editTarget, inTeaser))
    }
    if (!content.element) return null

    const component = resolveCustomElement(content.element)

    if (!component) return null

    // Each outermost paragraph is a page section with its own error boundary.
    // DrupalSection draws from the prop; the slot lets page components that
    // read their slots (useDrupalPageNodes) find the paragraph inside. It is
    // `$stable` so a parent's re-render does not re-render the section.
    if (!inBoundary && content.element.startsWith('paragraph-')) {
      return h(DrupalSection, { content }, { default: () => renderCustomElementsToVNodes(content, true), $stable: true })
    }
    // Drupal sends an empty PHP array as [] instead of {}.
    const props = Array.isArray(content.props) ? {} : (content.props ?? {})
    // Stir Tools sends `<slot>Edit` beside a text field only to people who may
    // edit it; the slot's markup then edits in place. Card text stays a link.
    const teaser = inTeaser || props.type === 'teaser'
    const slots = Object.fromEntries(Object.entries(content.slots ?? {}).map(([name, slot]) => {
      // One piece of text: Drupal sends it bare or as a one-item list.
      const text = typeof slot === 'string'
        || (Array.isArray(slot) && slot.length === 1 && typeof slot[0] === 'string')
      const target = !teaser && text ? props[`${name}Edit`] : undefined

      return [name, () => renderCustomElementsToVNodes(slot, inBoundary, target, teaser)]
    }))

    // Stir Tools sends `<slot>MediaEdit` beside an images field to people who
    // may change it. The element's edit tab picks it up; its slots start a new
    // scope so nested elements never inherit it.
    const mediaEdit = Object.entries(props).find(([key]) => key.endsWith('MediaEdit'))?.[1]

    if (mediaEdit === undefined) return h(component, props, slots)

    const scopedSlots = Object.fromEntries(Object.entries(slots).map(([name, render]) =>
      [name, () => h(MediaEditScope, { target: null }, { default: render })]))

    return h(MediaEditScope, { target: mediaEdit }, { default: () => h(component, props, scopedSlots) })
  }

  function renderCustomElements(content: DrupalElementContent): VNode | null {
    const nodes = renderCustomElementsToVNodes(content)

    return Array.isArray(nodes) ? h(Fragment, nodes as VNode[]) : nodes
  }

  /** A client for Drupal CE API paths, through the layer's proxy. */
  const $ceApi = () => $fetch.create({
    baseURL: CE_PROXY,
    credentials: 'include',
    headers: import.meta.server ? useRequestHeaders(['cookie']) : undefined,
  })

  /**
   * Fetches a Drupal menu by machine name through the layer's proxy. `data`
   * is the menu tree, or an empty list before it loads or if the fetch fails.
   */
  function useMenu<T = DrupalMenuTreeItem>(name: string, options: Omit<UseFetchOptions<T[]>, 'default'> = {}) {
    const path = menuEndpoint.replace('$$$NAME$$$', name).replace(/^\/+/, '')

    // A path from the root makes Nuxt fetch for this request while rendering,
    // so the page gets the menu's cache tags. Not `baseURL`: the browser's fetch
    // takes `/api/menu_items` to be inside `/api/menu` already and drops it.
    return useFetch<T[]>(`${MENU_PROXY}/${path}`, {
      key: `menu-${name}--${path}`,
      credentials: 'include',
      headers: import.meta.server ? useRequestHeaders(['cookie']) : undefined,
      getCachedData: (key: string) => nuxtApp.payload.data[key] as T[] | undefined,
      ...options,
      default: () => [],
    })
  }

  /** Applies a Drupal page's title and metatags to the document head. */
  function usePageHead(page: Ref<DrupalPageHead>, include: Array<'title' | 'meta' | 'link' | 'jsonld'> = ['title', 'meta', 'link', 'jsonld']) {
    useHead(() => ({
      ...(include.includes('title') && { title: page.value.title }),
      ...(include.includes('meta') && { meta: page.value.metatags?.meta }),
      ...(include.includes('link') && { link: page.value.metatags?.link }),
      ...(include.includes('jsonld') && {
        script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(page.value.metatags?.jsonld ?? []) }],
      }),
    }) as never)
  }

  return {
    $ceApi,
    renderCustomElements,
    renderCustomElementsToVNodes,
    resolveCustomElement,
    useMenu,
    usePageHead,
  }
}

const contentProp = { content: { type: [Object, Array, String] as PropType<DrupalElementContent>, default: null } }

const containsElement = (content: DrupalElementContent, elements: string[]): boolean => {
  if (!content || typeof content === 'string') return false
  if (Array.isArray(content)) return content.some(item => containsElement(item, elements))

  return elements.includes(content.element ?? '')
    || Object.values(content.slots ?? {}).some(slot => containsElement(slot, elements))
}

const MediaEditScope = defineComponent({
  name: 'DrupalMediaEditScope',
  props: { target: { type: [Object, null] as PropType<unknown>, required: false } },
  setup(props, { slots }) {
    provide(mediaEditScopeKey, normalizeMediaEditTarget(props.target))

    return () => slots.default?.()
  },
})

const DrupalSectionBody = defineComponent({
  name: 'DrupalSectionBody',
  props: contentProp,
  setup(props) {
    const { renderCustomElementsToVNodes } = useDrupalElements()

    return () => renderCustomElementsToVNodes(props.content, true)
  },
})

// Wakes as a section nears the screen, or at the visitor's first focus or
// press inside it (keyboard focus need not scroll); Vue replays that event.
const whenIdleOrNeeded: HydrationStrategy = (hydrate, forEachElement) => {
  let awake = false
  const wake = () => {
    if (awake) return
    awake = true
    hydrate()
  }
  const teardowns = [
    hydrateOnVisible({ rootMargin: '200px' })(wake, forEachElement),
    hydrateOnInteraction(['focusin', 'pointerdown'])(wake, forEachElement),
  ]

  return () => teardowns.forEach(teardown => teardown?.())
}

const DrupalSectionNearScreen = defineAsyncComponent({
  loader: () => Promise.resolve(DrupalSectionBody),
  hydrate: whenIdleOrNeeded,
})

/**
 * One page section: an outermost paragraph. A section that throws drops out
 * of the page, which still renders; each boundary buffers its server output
 * and keeps a payload entry. On the first load, sections wake when they come
 * near the screen or are first used, except those in `stirTheme.sections.hydrateImmediately`
 * (the hero, forms and separately loaded controls; see app.config).
 * Vue never hydrates a lazy section that re-renders first, so it takes its
 * content as a prop, which changes only with the page.
 */
const DrupalSection = defineComponent({
  name: 'DrupalSection',
  props: contentProp,
  setup(props) {
    const nuxtApp = useNuxtApp()
    const immediate = useAppConfig().stirTheme.sections?.hydrateImmediately ?? []
    const nearScreen = (import.meta.server || nuxtApp.isHydrating) && !containsElement(props.content, immediate)
    const body = nearScreen ? DrupalSectionNearScreen : DrupalSectionBody

    return () => h(NuxtErrorBoundary, null, {
      default: () => h(body, { content: props.content }),
      error: () => null,
    })
  },
})
