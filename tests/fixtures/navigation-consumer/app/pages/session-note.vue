<script setup lang="ts">
// Reads the session while rendering, as a site's account middleware does.
const { fetchSession, user } = useAuthSession()

await fetchSession()
</script>

<template>
  <p id="session-note">{{ user?.signed_out_reason ?? 'none' }}</p>
</template>
