<script setup lang="ts">
import type { AppContextBlock } from '#stir/composables/useAppContext'

const { renderCustomElements, getPage } = useStirDrupalCe()
const page = getPage()
const props = defineProps<{
  area: string
  as?: string
  ariaLabel?: string
}>()

const {
  data: appContextBlocks,
  status: appContextStatus,
  error: appContextError,
  execute: loadAppContextBlocks,
} = useAppRegionBlocks(() => props.area, { immediate: false })

function normalizeRegionBlocks(raw: unknown): AppContextBlock[] {
  if (Array.isArray(raw)) return raw as AppContextBlock[]
  if (raw && typeof raw === 'object') {
    return Object.values(raw as Record<string, AppContextBlock>)
  }
  return []
}

const pageBlocks = computed(() => normalizeRegionBlocks(page.value?.blocks?.[props.area]))

function loadMissingBlocks() {
  if (appContextStatus.value !== 'success') return loadAppContextBlocks()
}

onServerPrefetch(loadMissingBlocks)
if (import.meta.client) {
  void loadMissingBlocks()
  // Nuxt does not request the next page's context after a failed one.
  watch(appContextStatus, (status) => { if (status === 'idle') void loadMissingBlocks() })
}

// While the next page's blocks load, the area keeps the blocks it shows, so
// the page does not jump. The first load has none to keep.
const region = computed<{ area: string, blocks: AppContextBlock[] }>((previous) => {
  const { area } = props

  if (appContextBlocks.value === undefined && !appContextError.value
    && (appContextStatus.value === 'idle' || appContextStatus.value === 'pending')) {
    return previous?.area === area ? previous : { area, blocks: [] }
  }

  return { area, blocks: appContextBlocks.value?.length ? appContextBlocks.value : pageBlocks.value }
})
const regionBlocks = computed(() => region.value.blocks)
</script>

<template>
  <template v-if="regionBlocks.length">
    <component :is="as" v-if="as" :aria-label="ariaLabel">
      <component :is="renderCustomElements(regionBlocks)" />
    </component>

    <component :is="renderCustomElements(regionBlocks)" v-else />
  </template>
</template>
