import { useResizeObserver } from '@vueuse/core'

/**
 * Publishes the fixed header's top-of-page height as `--ui-header-height` on
 * the root element, so hero padding and any `calc(var(--ui-header-height)...)`
 * follow header customisation. Only the unscrolled state is measured: the
 * value is kept while the header shrinks, so content does not move on scroll.
 * `height` is an optional configured length emitted in the server HTML.
 */
export function useHeaderHeight(
  header: Ref<HTMLElement | null>,
  scrolled: Ref<boolean>,
  height?: string,
) {
  if (height) useHead({ style: [{ innerHTML: `:root{--ui-header-height:${height}}` }] })

  if (!import.meta.client) return

  const publish = () => {
    if (scrolled.value || !header.value) return
    document.documentElement.style.setProperty('--ui-header-height', `${header.value.offsetHeight}px`)
  }

  useResizeObserver(header, publish)
  onMounted(publish)
  watch(scrolled, publish)
  onBeforeUnmount(() => {
    document.documentElement.style.removeProperty('--ui-header-height')
  })
}
