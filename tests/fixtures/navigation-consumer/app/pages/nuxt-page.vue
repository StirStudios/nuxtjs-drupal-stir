<script setup lang="ts">
// A route Drupal does not render, with a hero of its own.
const requestFetch = useRequestFetch()
const { data } = await useAsyncData('nuxt-page', async () => {
  await requestFetch('/api/app-context')
  await requestFetch('/api/menu/api/menu_items/main')
  await new Promise(resolve => setTimeout(resolve, 100))
  return 'Nuxt page body'
})
</script>

<template>
  <p id="page-body">{{ data }}</p>
</template>
