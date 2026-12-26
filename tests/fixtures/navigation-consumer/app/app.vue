<script setup lang="ts">
// Shared UI outside the page reads the current Drupal page, as the header,
// breadcrumbs and region areas do. The hero of every route named *-hero, and of
// the Nuxt page, is drawn there too, as the layer's default layout does.
const page = useStirDrupalCe().getPage()
const route = useRoute()
const hasRouteHero = computed(() => /-hero$|^\/nuxt-page$/.test(route.path))
const siteName = useStirSiteName('Default name')
const menuItems = [{ label: 'Menu', children: [{ label: 'Menu to other', to: '/other-hero' }] }]
</script>

<template>
  <UNavigationMenu class="fixed top-0 right-40 z-50" :items="menuItems" />
  <p id="shared-title">{{ page.title || '(empty)' }}</p>
  <p id="site-name">{{ siteName }}</p>
  <RegionArea area="top" as="aside" />
  <RouteHero v-if="hasRouteHero" />
  <NuxtPage />
</template>
