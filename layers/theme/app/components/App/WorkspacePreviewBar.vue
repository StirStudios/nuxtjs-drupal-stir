<script setup lang="ts">
import {
  WORKSPACE_PREVIEW_INACTIVE,
  type WorkspacePreviewState,
} from '../../../../core/shared/types/workspacePreview'

// Tells a visitor they are seeing an upcoming update, not Live, with a way
// back: a client who followed a review link, or an editor working in the
// update. Renders nothing on Live.
const { data } = await useFetch<WorkspacePreviewState>('/api/workspace-preview', {
  key: 'stir-workspace-preview',
  default: () => WORKSPACE_PREVIEW_INACTIVE,
})

const state = computed(() => (data.value?.active ? data.value : null))
const releaseDate = computed(() => {
  const publishOn = state.value?.publishOn ?? 0

  return publishOn
    ? new Date(publishOn * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : ''
})

const leaving = ref(false)
const failed = ref(false)

async function returnToLive() {
  leaving.value = true
  failed.value = false
  try {
    await $fetch('/api/workspace-preview/exit', { method: 'POST' })
    // Reload so nothing from the update stays on the page.
    window.location.reload()
  }
  catch {
    failed.value = true
    leaving.value = false
  }
}
</script>

<template>
  <aside
    v-if="state"
    aria-label="Upcoming update"
    class="fixed inset-x-0 bottom-0 z-[70] bg-warning text-inverted shadow-lg"
  >
    <UContainer class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 py-3 text-center text-sm font-medium">
      <p class="m-0">
        <template v-if="state.mode === 'editing'">
          You're editing the upcoming update <strong>{{ state.label }}</strong>. Changes you make here are not live.
        </template>
        <template v-else>
          You're previewing an upcoming update: <strong>{{ state.label }}</strong>. This is not the live site.
        </template>
        {{ releaseDate ? `Goes live ${releaseDate}.` : 'Not scheduled yet.' }}
        <span v-if="failed" role="alert"> Couldn't return to the live site. Try again.</span>
      </p>
      <UButton
        color="neutral"
        :label="state.mode === 'editing' ? 'Switch to Live' : 'View live site'"
        :loading="leaving"
        size="sm"
        variant="solid"
        @click="returnToLive"
      />
    </UContainer>
  </aside>
</template>
