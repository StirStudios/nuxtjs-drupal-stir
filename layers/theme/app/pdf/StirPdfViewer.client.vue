<script setup lang="ts">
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

// Drupal's PDF endpoint is read through the site's own /api/pdf, which Nuxt
// relays to Drupal, so the browser never needs CORS from the CMS.
const src = computed(() => {
  if (!props.src || !URL.canParse(props.src, window.location.origin)) return props.src

  const url = new URL(props.src, window.location.origin)

  return url.pathname === '/api/pdf' ? `${url.pathname}${url.search}` : props.src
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
