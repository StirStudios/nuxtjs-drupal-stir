<script setup lang="ts">
// A route Drupal does not render, with a hero of its own.
const requestFetch = useRequestFetch()
const { useMenu } = useStirDrupalCe()
const { data } = await useAsyncData('nuxt-page', async () => {
  await requestFetch('/api/app-context')
  await new Promise(resolve => setTimeout(resolve, 100))
  return 'Nuxt page body'
})

const { data: menu } = await useMenu('main')
</script>

<template>
  <div>
    <p id="page-body">{{ data }}</p>
    <p id="menu-title">{{ menu[0]?.title }}</p>
  </div>
</template>
