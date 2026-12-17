<script setup lang="ts">
// A route Drupal does not render, with a hero of its own.
const { data } = await useAsyncData('nuxt-page', async () => {
  await new Promise(resolve => setTimeout(resolve, 100))
  return 'Nuxt page body'
})
</script>

<template>
  <p id="page-body">{{ data }}</p>
</template>
