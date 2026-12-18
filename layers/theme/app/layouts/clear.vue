<script setup lang="ts">
import { hasPageHeroParagraph } from '#stir/utils/routeHero'

const { hasEditorialAccess } = usePageContext()
const { clearLayout, routeHero } = useAppConfig().stirTheme
const { hero } = useRouteHero()
const page = useStirDrupalCe().getPage()
// Nodes never draw their hero slot in this layout, so the page's one h1 comes
// from here: the route hero when it is on, otherwise the hero's title alone.
// Drupal adds an empty Hero to a page without one, which still counts as a hero.
const hasHeroParagraph = computed(() => hasPageHeroParagraph(page.value))
</script>

<template>
  <div class="flex min-h-dvh flex-col overflow-x-clip">
    <LazyDrupalTabs v-if="hasEditorialAccess" />
    <UMain id="main-content" as="main" class="flex-1" role="main" tabindex="-1">
      <LazyRouteHero v-if="routeHero.enabled && hasHeroParagraph" />
      <h1 v-else-if="hero" :class="hero.hideTitle ? 'sr-only' : clearLayout.title">
        {{ hero.title }}
      </h1>
      <slot />
    </UMain>
  </div>
</template>
