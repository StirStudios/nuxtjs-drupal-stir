<script setup lang="ts">
// Tells a visitor they are seeing an upcoming update, not Live, with a way
// back: a client who followed a review link, or an editor working in the
// update. Renders nothing on Live.
const { data } = await useWorkspacePreview()

const state = computed(() => (data.value?.active ? data.value : null))
const releaseDate = computed(() => {
  const publishOn = state.value?.publishOn ?? 0

  return publishOn
    ? new Date(publishOn * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : ''
})

// Other bottom-docked chrome (the admin dock) sits above this bar: its height
// goes in --stir-preview-bar-height on the page root. Measured with the
// browser's ResizeObserver: this bar is on every page, so a helper library
// here would join every visitor's first download.
const bar = ref<HTMLElement | null>(null)
const height = ref(0)
let observer: ResizeObserver | undefined

watch(bar, (element) => {
  observer?.disconnect()
  height.value = element?.offsetHeight ?? 0
  if (!element) return
  observer = new ResizeObserver(() => {
    height.value = element.offsetHeight
  })
  observer.observe(element)
}, { flush: 'post' })

watchEffect(() => {
  if (!import.meta.client) return
  document.documentElement.style.setProperty('--stir-preview-bar-height', `${state.value ? height.value : 0}px`)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  document.documentElement.style.removeProperty('--stir-preview-bar-height')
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
  <!-- Admin chrome: fixed neutral colours, the admin font and a plain button,
       so no site theme (colours, fonts, button styles) restyles it. The
       editorial layer is optional, so it can't use the admin-ui stylesheet. -->
  <aside
    v-if="state"
    ref="bar"
    aria-label="Upcoming update"
    class="fixed inset-x-0 bottom-0 z-[70] border-t-4 border-amber-400 bg-zinc-900 font-admin text-sm leading-5 font-normal tracking-normal text-white normal-case shadow-lg"
  >
    <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3 text-center">
      <p class="m-0 font-admin text-sm leading-5 tracking-normal text-white normal-case">
        <template v-if="state.mode === 'editing'">
          You're editing the upcoming update <strong class="font-semibold text-amber-300">{{ state.label }}</strong>. Changes you make here are not live.
        </template>
        <template v-else>
          You're previewing an upcoming update: <strong class="font-semibold text-amber-300">{{ state.label }}</strong>. This is not the live site.
        </template>
        <!-- The browser's own time zone and locale replace the server's. -->
        <span data-allow-mismatch="text">{{ releaseDate ? `Goes live ${releaseDate}.` : 'Not scheduled yet.' }}</span>
        <span v-if="failed" role="alert"> Couldn't return to the live site. Try again.</span>
      </p>
      <button
        class="m-0 inline-flex min-h-8 cursor-pointer items-center rounded border-0 bg-white px-3 py-1.5 font-admin text-sm leading-5 font-medium tracking-normal text-zinc-900 normal-case shadow-none hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 disabled:cursor-wait disabled:opacity-70"
        :disabled="leaving"
        type="button"
        @click="returnToLive"
      >
        {{ leaving ? 'Returning…' : state.mode === 'editing' ? 'Switch to Live' : 'View live site' }}
      </button>
    </div>
  </aside>
</template>
