<script setup lang="ts">
import { editPanelFrameUrl } from '../../composables/useEditPanel'
import { focusWhenReady } from '../../utils/editActionFocus'

// Drupal's edit form in a frame over the page. The embedded page talks back
// with postMessage (Stir Tools' embed contract):
// - `stir:ready` once the form has loaded; without it soon after the frame loads (another
//   domain, a signed-out session, a refused frame, or just a slow form) the
//   panel offers the full page, and still shows the form if it arrives;
// - `stir:dirty {dirty}` so closing asks before losing changes;
// - `stir:saved {url}` after a save: the panel closes and the page refreshes,
//   or moves to `url` (root-relative) when the item now lives elsewhere.
//   Blocks, menus and paragraphs send null: stay and refresh. Deletes leave
//   the panel in Drupal (target=_top), so a save never means "page gone".
// Escape inside the frame never reaches the page: the panel's own close
// button is the way out.
// Drupal's ready message arrives with or just before the frame's load; a
// frame that loaded without it (refused, signed out, another domain) gets the
// offer soon after. A frame that never loads gets it at the upper limit.
const AFTER_LOAD_MS = 1000
const READY_LIMIT_MS = 15000

const { url, close } = useEditPanel()
const refreshPage = usePageRefresh()
const route = useRoute()

const frame = useTemplateRef<HTMLIFrameElement>('frame')
const ready = ref(false)
const dirty = ref(false)
const slow = ref(false)
let opener: HTMLElement | null = null
let readyTimer: ReturnType<typeof setTimeout> | undefined

const frameUrl = computed(() => url.value ? editPanelFrameUrl(url.value) : '')
const frameOrigin = computed(() => frameUrl.value ? new URL(frameUrl.value).origin : '')

const open = computed({
  get: () => Boolean(url.value),
  set: (value) => {
    if (!value) requestClose()
  },
})

function finish() {
  clearTimeout(readyTimer)
  close()
  ready.value = false
  dirty.value = false
  slow.value = false
  const target = opener

  opener = null
  void nextTick(() => target?.isConnected && target.focus())
}

function requestClose() {
  if (dirty.value && !window.confirm('Close without saving your changes?')) return
  finish()
}

async function handleSaved(next: unknown) {
  const link = url.value

  finish()

  const path = typeof next === 'string' ? new URL(next, window.location.href).pathname : null

  if (path && path !== route.path) {
    await navigateTo(path, { replace: true })

    return
  }
  await refreshPage()
  // A save that changes a section's structure redraws it, and the tab that
  // opened the panel with it: focus the redrawn tab with the same link.
  if (link && !document.activeElement?.closest('[data-admin-ui-controls]')) {
    await focusWhenReady(`[data-edit-to="${CSS.escape(link)}"]`)
  }
}

function onMessage(event: MessageEvent) {
  if (event.origin !== frameOrigin.value || event.source !== frame.value?.contentWindow) return
  const data = event.data as { type?: unknown, dirty?: unknown, url?: unknown } | null

  if (data?.type === 'stir:ready') {
    // Also after a link inside the panel: a new form, nothing changed yet.
    ready.value = true
    dirty.value = false
    clearTimeout(readyTimer)
  }
  else if (data?.type === 'stir:dirty') {
    dirty.value = data.dirty === true
  }
  else if (data?.type === 'stir:saved') {
    void handleSaved(data.url)
  }
}

watch(url, (link) => {
  clearTimeout(readyTimer)
  if (!link) return
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  ready.value = false
  slow.value = false
  readyTimer = setTimeout(() => {
    slow.value = !ready.value
  }, READY_LIMIT_MS)
})

function onFrameLoad() {
  if (ready.value) return
  clearTimeout(readyTimer)
  readyTimer = setTimeout(() => {
    slow.value = !ready.value
  }, AFTER_LOAD_MS)
}

onMounted(() => window.addEventListener('message', onMessage))
onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage)
  clearTimeout(readyTimer)
})
</script>

<template>
  <USlideover
    v-model:open="open"
    :dismissible="false"
    side="right"
    title="Edit in Drupal"
    :ui="{ content: 'admin-ui admin-ui-scope max-w-[min(56rem,100vw)] sm:max-w-[min(56rem,100vw)]', title: 'text-base font-semibold', body: 'p-0 sm:p-0 flex' }"
    @close:prevent="requestClose"
  >
    <template #actions>
      <UButton
        v-if="url"
        color="neutral"
        external
        icon="i-lucide-external-link"
        label="Open in Drupal"
        size="sm"
        :to="url"
        variant="ghost"
      />
    </template>
    <template #body>
      <div class="relative flex min-h-0 flex-1">
        <div v-if="!ready" class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <EditLoadingState label="Loading Drupal's form" />
          <template v-if="slow">
            <p class="text-sm text-muted" role="status">
              Drupal's form is taking a while. It may not open here.
            </p>
            <UButton
              color="neutral"
              icon="i-lucide-external-link"
              label="Open the full page"
              size="sm"
              :to="url ?? undefined"
              variant="outline"
            />
          </template>
        </div>
        <iframe
          v-if="frameUrl"
          ref="frame"
          class="min-h-[80vh] w-full flex-1 border-0"
          :class="ready ? 'opacity-100' : 'opacity-0'"
          :src="frameUrl"
          title="Drupal edit form"
          @load="onFrameLoad"
        />
      </div>
    </template>
  </USlideover>
</template>
