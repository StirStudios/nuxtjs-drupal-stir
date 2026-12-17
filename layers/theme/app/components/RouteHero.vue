<script setup lang="ts">
const { hero } = useRouteHero()
</script>

<template>
  <RouteHeroSection v-if="hero" :hero="hero" />
</template>
