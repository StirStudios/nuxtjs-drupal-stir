<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { LinkSearchItem, LinkSearchResponse } from '#stir/types'

/**
 * The Link box: searches pages by title, or takes a typed address. Used by
 * the link field panel and the rich text editor's link button.
 */
export type LinkAddress = { uri: string, label: string, page?: LinkSearchItem }

const props = withDefaults(defineProps<{
  /** Search pages; off when the field takes only external addresses. */
  canSearch?: boolean
}>(), { canSearch: true })

const address = defineModel<LinkAddress | undefined>()
const searchTerm = ref('')
const searching = ref(false)
const results = ref<LinkAddress[]>([])
const open = ref(false)

const search = useDebounceFn(async (q: string) => {
  if (!props.canSearch || q.trim().length < 2) {
    results.value = []
    return
  }
  searching.value = true
  try {
    const answer = await $fetch<LinkSearchResponse>('/api/link-search', { query: { q } })
    // An exact title match comes first; Drupal's order is kept otherwise.
    const exact = (label: string) => label.trim().toLowerCase() === q.trim().toLowerCase() ? 0 : 1

    results.value = answer.items
      .map(page => ({ uri: page.uri, label: page.label, page }))
      .sort((a, b) => exact(a.label) - exact(b.label))
  }
  catch {
    results.value = []
  }
  finally {
    searching.value = false
  }
}, 250)

watch(searchTerm, search)

// While searching only the matches show; otherwise the current address.
const items = computed(() => {
  if (searchTerm.value.trim()) return results.value

  return address.value ? [address.value] : []
})

// A typed address is used as it is; Drupal decides what it accepts.
function useTyped(typed: string): void {
  const uri = typed.trim()

  if (uri) address.value = { uri, label: uri }
}

defineExpose({ close: () => { open.value = false }, useTyped })
</script>

<template>
  <UInputMenu
    v-model="address"
    v-model:open="open"
    v-model:search-term="searchTerm"
    by="uri"
    class="w-full"
    create-item="always"
    ignore-filter
    :items="items"
    :loading="searching"
    :trailing-icon="canSearch ? undefined : false"
    @create="useTyped"
  >
    <template #create-item-label="{ item }">Use “{{ item }}”</template>
    <template #empty>{{ canSearch ? 'Type to search pages.' : 'Type an address.' }}</template>
  </UInputMenu>
</template>
