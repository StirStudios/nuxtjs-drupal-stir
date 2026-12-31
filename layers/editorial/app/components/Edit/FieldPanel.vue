<script setup lang="ts">
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'

/**
 * The frame of an in-place field editor (dates, links): its loading state,
 * error, Cancel and Save. Escape cancels without closing a surrounding
 * drawer, and the first box takes focus once loaded.
 */
const props = defineProps<{
  loading: boolean
  ready: boolean
  saving: boolean
  error: string
}>()

const emit = defineEmits<{
  cancel: []
  save: []
}>()

const panel = useTemplateRef<HTMLElement>('panel')

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  // An open list (the Link box's search) closes first; the panel stays.
  const target = event.target as HTMLElement | null

  if (event.defaultPrevented || target?.getAttribute('aria-expanded') === 'true') return
  event.stopPropagation()
  emit('cancel')
}

watch(() => props.loading, async (loading) => {
  if (loading) return
  await nextTick()
  panel.value?.querySelector<HTMLElement>('input')?.focus()
}, { immediate: true })
</script>

<template>
  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <div
      ref="panel"
      class="admin-ui admin-ui-scope admin-ui-panel max-w-full space-y-3 rounded-lg p-3"
      @keydown="onKeydown"
    >
      <LazyEditLoadingState v-if="loading" />
      <slot v-else-if="ready" />

      <p v-if="error" class="admin-ui-status-error text-sm" role="alert">{{ error }}</p>

      <div class="flex flex-wrap justify-end gap-2">
        <UButton color="neutral" icon="i-lucide-x" label="Cancel" size="sm" variant="soft" @click="emit('cancel')" />
        <UButton
          color="neutral"
          :disabled="!ready"
          icon="i-lucide-save"
          label="Save"
          :loading="saving"
          size="sm"
          variant="solid"
          @click="emit('save')"
        />
      </div>
    </div>
  </UTheme>
</template>
