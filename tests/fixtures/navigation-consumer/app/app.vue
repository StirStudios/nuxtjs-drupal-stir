<script setup lang="ts">
// Shared UI outside the page reads the current Drupal page, as the header,
// breadcrumbs and region areas do. The hero of every route named *-hero, and of
// the Nuxt page, is drawn there too, as the layer's default layout does.
const page = useStirDrupalCe().getPage()
const route = useRoute()
const hasRouteHero = computed(() => /-hero$|^\/nuxt-page$/.test(route.path))
</script>

<template>
  <p id="shared-title">{{ page.title || '(empty)' }}</p>
  <RouteHero v-if="hasRouteHero" />
  <NuxtPage />
</template>
