import { useScroll } from '@vueuse/core'
import { computed, nextTick, toValue, watch, watchEffect } from 'vue'
import type { MaybeRefOrGetter } from 'vue'

/** The widest an edge fade gets, in pixels (3rem). */
const FADE = 48

/**
 * A row that scrolls sideways (tabs, choice pills on a phone): it fades the
 * edge on whichever side has more, and centres an item by scrolling only the
 * row, never the page. While `enabled` is false it does neither.
 *
 * Each fade's width follows the scroll position, so it narrows to nothing over
 * the last 3rem before an edge and grows back the same way. A mask can't be
 * transitioned, so this is what keeps it from snapping on or off.
 */
export function useScrollRow(
  row: MaybeRefOrGetter<HTMLElement | null | undefined>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const { x, measure } = useScroll(row)
  const fade = computed(() =>
    toValue(enabled)
      ? [
          'mask-l-from-[calc(100%-var(--scroll-fade-l,0px))]',
          'mask-r-from-[calc(100%-var(--scroll-fade-r,0px))]',
        ]
      : [],
  )

  watchEffect(() => {
    const list = toValue(row)

    if (!list?.style) return
    const max = Math.max(0, list.scrollWidth - list.clientWidth)
    const left = toValue(enabled) ? Math.min(FADE, Math.max(0, x.value)) : 0
    const right = toValue(enabled) ? Math.min(FADE, Math.max(0, max - x.value)) : 0

    list.style.setProperty('--scroll-fade-l', `${left}px`)
    list.style.setProperty('--scroll-fade-r', `${right}px`)
  })

  watch(() => [toValue(row), toValue(enabled)], () => nextTick(measure))

  function center(item: HTMLElement | null | undefined) {
    const list = toValue(row)

    if (!toValue(enabled) || !list || !item) return
    list.scrollTo({
      // Measured against the row, whatever the item's offset parent.
      left:
        list.scrollLeft
        + item.getBoundingClientRect().left
        - list.getBoundingClientRect().left
        - (list.clientWidth - item.offsetWidth) / 2,
      behavior: 'smooth',
    })
  }

  return { fade, center }
}
