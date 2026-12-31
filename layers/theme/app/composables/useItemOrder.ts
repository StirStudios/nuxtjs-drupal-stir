import { computed, provide, toValue, type MaybeRefOrGetter } from 'vue'
import { createItemOrderAction, drupalViewItemOrderKey } from '#stir/utils/drupalViewContext'

/**
 * A list Drupal lets the current user reorder: a View, or a paragraph's child
 * items (Timeline, Accordion, Carousel, Tabs). Drupal marks it with
 * `item_order`. The list's own edit tab offers "Reorder items", and so does
 * each card or item tab directly inside it (not the blocks inside a card).
 */
export function useItemOrder(
  enabled: MaybeRefOrGetter<unknown>,
  paragraphId: MaybeRefOrGetter<unknown>,
) {
  const id = computed(() => {
    const value = Number(toValue(paragraphId))

    return toValue(enabled) === true && Number.isInteger(value) && value > 0 ? value : null
  })

  provide(drupalViewItemOrderKey, id)

  return {
    itemOrderParagraphId: id,
    itemOrderActions: computed(() => id.value === null ? [] : [createItemOrderAction(id.value)]),
  }
}
