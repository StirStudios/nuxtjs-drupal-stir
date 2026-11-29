<script setup lang="ts">
import { resolveDrupalCeConfig } from '../../../foundation/shared/utils/drupalCeConfig'

// Replaces the StirPdfViewer stub when the project installs the
// vue-pdf-viewer-core Nuxt module (0.4.0 or later), which registers PdfViewer.
defineOptions({
  inheritAttrs: false,
})

const props = defineProps<{
  src?: string
  title?: string
}>()

const attrs = useAttrs()
const { drupalBaseUrl } = resolveDrupalCeConfig(useRuntimeConfig().public)
const drupalHost = URL.canParse(drupalBaseUrl) ? new URL(drupalBaseUrl).host : ''

// Drupal hands out a file's public address: the CDN in production, which the
// browser reads directly, or the Drupal host where there is no CDN (local
// sites), which is read through the site's own /api/pdf relay instead of
// asking the CMS for CORS. Drupal's former /api/pdf address is relayed too.
const src = computed(() => {
  if (!props.src || !URL.canParse(props.src, window.location.origin)) return props.src

  const url = new URL(props.src, window.location.origin)

  if (url.pathname === '/api/pdf') return `/api/pdf${url.search}`
  if (url.host === drupalHost) return `/api/pdf?${new URLSearchParams({ src: url.pathname })}`

  return props.src
})
</script>

<template>
  <!-- The toolbar sticks below the pinned header and editorial tabs; sites
       with more fixed chrome override --stir-pdf-toolbar-offset. -->
  <PdfViewer
    v-if="src"
    v-bind="attrs"
    class="[--lpv-toolbar-offset:var(--stir-pdf-toolbar-offset,calc(var(--ui-header-height)+var(--stir-editorial-offset,0px)))]"
    :src="src"
    :title="props.title"
  />
</template>
