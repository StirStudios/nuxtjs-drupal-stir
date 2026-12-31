<script setup lang="ts">
import { editPanelFrameUrl } from '../../composables/useEditPanel'

// Drupal's edit form in a frame over the page. The embedded page talks back
// with postMessage (Stir Tools' embed contract):
// - `stir:ready` once the form has loaded; without it in a few seconds (another
//   domain, a signed-out session, a refused frame) the full page opens instead;
// - `stir:dirty {dirty}` so closing asks before losing changes;
// - `stir:saved {url}` after a save: the panel closes and the page refreshes,
//   or moves to `url` (root-relative) when the item now lives elsewhere.
//   Blocks, menus and paragraphs send null: stay and refresh. Deletes leave
//   the panel in Drupal (target=_top), so a save never means "page gone".
// Escape inside the frame never reaches the page: the panel's own close
// button is the way out.
const READY_TIMEOUT_MS = 4000

const { url, close } = useEditPanel()
const refreshPage = usePageRefresh()
const route = useRoute()

const frame = useTemplateRef<HTMLIFrameElement>('frame')
const ready = ref(false)
const dirty = ref(false)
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
  const target = opener

  opener = null
  void nextTick(() => target?.isConnected && target.focus())
}

function requestClose() {
  if (dirty.value && !window.confirm('Close without saving your changes?')) return
  finish()
}

async function handleSaved(next: unknown) {
  finish()

  const path = typeof next === 'string' ? new URL(next, window.location.href).pathname : null

  if (path && path !== route.path) await navigateTo(path, { replace: true })
  else await refreshPage()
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
  readyTimer = setTimeout(() => {
    if (ready.value) return
    finish()
    window.location.assign(link)
  }, READY_TIMEOUT_MS)
})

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
    :ui="{ content: 'admin-ui max-w-[min(56rem,100vw)]', body: 'p-0 sm:p-0 flex' }"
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
        <EditLoadingState v-if="!ready" class="absolute inset-0" label="Loading Drupal's form" />
        <iframe
          v-if="frameUrl"
          ref="frame"
          class="min-h-[80vh] w-full flex-1 border-0"
          :class="ready ? 'opacity-100' : 'opacity-0'"
          :src="frameUrl"
          title="Drupal edit form"
        />
      </div>
    </template>
  </USlideover>
</template>
