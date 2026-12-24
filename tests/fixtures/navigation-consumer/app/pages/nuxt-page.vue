<script setup lang="ts">
// A route Drupal does not render, with a hero of its own.
const requestFetch = useRequestFetch()
const { useMenu } = useStirDrupalCe()
const { data } = await useAsyncData('nuxt-page', async () => {
  await requestFetch('/api/app-context')
  await new Promise(resolve => setTimeout(resolve, 100))
  return 'Nuxt page body'
})

await useMenu('main')
</script>

<template>
  <p id="page-body">{{ data }}</p>
</template>
