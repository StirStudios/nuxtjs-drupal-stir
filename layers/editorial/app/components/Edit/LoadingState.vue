<script setup lang="ts">
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'

withDefaults(
  defineProps<{
    label?: string
    /** Pixels to keep, such as the height of what the editor replaces. */
    height?: number
  }>(),
  {
    label: 'Loading editor',
    height: undefined,
  },
)

useAdminUiStyles()
</script>

<template>
  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <div
      class="admin-ui admin-ui-scope admin-ui-loading-state"
      role="status"
      :style="height ? { minHeight: `max(8rem, ${height}px)` } : undefined"
    >
      <UIcon
        aria-hidden="true"
        class="admin-ui-loading-icon"
        name="i-lucide-loader-circle"
      />
      <span class="sr-only">{{ label }}</span>
    </div>
  </UTheme>
</template>
