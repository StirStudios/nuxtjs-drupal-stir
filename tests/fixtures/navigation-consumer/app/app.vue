<script setup lang="ts">
// Shared UI outside the page reads the current Drupal page, as the header,
// breadcrumbs and region areas do. Routes with a hero in app.config.ts draw it
// there too, as the layer's default layout does.
const page = useStirDrupalCe().getPage()
const route = useRoute()
const { routeHero } = useAppConfig().stirTheme
const hasRouteHero = computed(() => routeHero.routes?.some(({ path }) => path === route.path))
</script>

<template>
  <p id="shared-title">{{ page.title || '(empty)' }}</p>
  <RouteHero v-if="hasRouteHero" />
  <NuxtPage />
</template>
