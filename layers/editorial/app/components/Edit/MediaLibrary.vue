<script setup lang="ts">
import { refDebounced, useEventListener } from '@vueuse/core'
import type { MediaImageOrientation, MediaEditBundle, MediaLibraryItem, MediaLibraryPage, MediaUploadDuplicate, MediaUploadResponse } from '#stir/types'
import { formatMediaBytes, mediaAcceptList, mediaFileProblem, mediaUploadApiPath } from '#stir/utils/mediaEditTarget'
import { editErrorMessage } from '../../utils/editErrorMessage'

// A picker, not a manager: search, upload and choose. Choosing emits the item;
// the caller decides whether it replaces or adds.
const props = defineProps<{
  bundle: MediaEditBundle
  /** Items already in the field, marked as chosen. */
  chosen: number[]
  /** No more can be added. */
  full?: boolean
}>()

const emit = defineEmits<{
  (e: 'pick', item: MediaLibraryItem, altSuggested: boolean): void
}>()

const query = ref('')
const debouncedQuery = refDebounced(query, 250)
const orientation = ref<MediaImageOrientation | 'all'>('all')
const orientationOptions = [
  { label: 'All orientations', value: 'all' },
  { label: 'Landscape', value: 'landscape' },
  { label: 'Portrait', value: 'portrait' },
  { label: 'Square', value: 'square' },
]
const orientationIcon: Record<MediaImageOrientation, string> = {
  landscape: 'i-lucide-rectangle-horizontal',
  portrait: 'i-lucide-rectangle-vertical',
  square: 'i-lucide-square',
}
const orientationLabel: Record<MediaImageOrientation, string> = { landscape: 'Landscape', portrait: 'Portrait', square: 'Square' }
const items = ref<MediaLibraryItem[]>([])
const next = ref<number | null>(null)
const loading = ref(false)
const error = ref('')
const uploading = ref<string[]>([])
const duplicate = ref<MediaLibraryItem | null>(null)
const announcement = ref('')
const dragging = ref(false)
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')

// Pages already fetched while the window is open, so going back to a search
// or filter is instant. A newer search cancels the one still in flight, so a
// slow answer can never replace a newer one.
const pages = new Map<string, MediaLibraryPage>()
let inFlight: AbortController | undefined

async function load(page = 0): Promise<void> {
  const params = {
    bundle: props.bundle.id,
    page,
    ...(debouncedQuery.value ? { q: debouncedQuery.value } : {}),
    ...(orientation.value !== 'all' ? { orientation: orientation.value } : {}),
  }
  const key = JSON.stringify(params)

  inFlight?.abort()
  const controller = new AbortController()

  inFlight = controller
  loading.value = true
  error.value = ''

  try {
    const result = pages.get(key)
      ?? await $fetch<MediaLibraryPage>('/api/media/library', { query: params, signal: controller.signal })

    pages.set(key, result)
    items.value = page === 0 ? result.items : [...items.value, ...result.items]
    next.value = result.next
    announcement.value = `${items.value.length} ${items.value.length === 1 ? 'item' : 'items'} shown.`
  }
  catch (cause) {
    if (!controller.signal.aborted) error.value = editErrorMessage(cause, 'Unable to load the media library.')
  }
  finally {
    if (inFlight === controller) loading.value = false
  }
}

watch([debouncedQuery, orientation], () => load(0), { immediate: true })

function pick(item: MediaLibraryItem, altSuggested = false): void {
  if (props.full && !props.chosen.includes(item.mid)) return
  duplicate.value = null
  emit('pick', item, altSuggested)
  announcement.value = `${item.name} chosen.`
}

async function upload(files: File[]): Promise<void> {
  duplicate.value = null
  error.value = ''

  // One request per file: small, and each file fails or succeeds on its own.
  for (const file of files) {
    const problem = mediaFileProblem(file, props.bundle)

    if (problem) {
      error.value = problem
      continue
    }

    uploading.value.push(file.name)
    announcement.value = `Uploading ${file.name}.`

    try {
      const body = new FormData()

      body.append('file', file)
      const result = await $fetch<MediaUploadResponse>(mediaUploadApiPath(props.bundle.id), { method: 'POST', body })

      items.value = [result.item, ...items.value.filter(item => item.mid !== result.item.mid)]
      pages.clear()
      pick(result.item, result.altSource === 'auto')
    }
    catch (cause) {
      const data = (cause as { data?: { data?: MediaUploadDuplicate } })?.data?.data

      if (data?.duplicate) {
        // Never a second copy: offer the one already in the library.
        duplicate.value = data.item
        announcement.value = `${file.name} is already in the media library.`
      }
      else {
        error.value = editErrorMessage(cause, `Unable to upload ${file.name}.`)
      }
    }
    finally {
      uploading.value = uploading.value.filter(name => name !== file.name)
    }
  }
}

// While the window is open, a file dragged anywhere is the window's: dropped
// inside it, it uploads; dropped elsewhere (the overlay) it is ignored, so the
// browser never opens it in place of the page and loses the editor's changes.
// A counter, not dragleave alone, so moving over thumbnails cannot stick.
const root = useTemplateRef<HTMLElement>('root')
let dragDepth = 0
const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files')

if (import.meta.client) {
  useEventListener(document, 'dragenter', (event: DragEvent) => {
    if (!carriesFiles(event)) return
    dragDepth += 1
    dragging.value = !props.full
  })
  useEventListener(document, 'dragleave', (event: DragEvent) => {
    if (!carriesFiles(event)) return
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) dragging.value = false
  })
  useEventListener(document, 'dragover', (event: DragEvent) => {
    if (carriesFiles(event)) event.preventDefault()
  })
  useEventListener(document, 'drop', (event: DragEvent) => {
    if (!carriesFiles(event)) return
    event.preventDefault()
    dragDepth = 0
    dragging.value = false

    const dialog = root.value?.closest('[role="dialog"]')

    if (dialog && event.target instanceof Node && dialog.contains(event.target)) {
      onFiles(event.dataTransfer?.files)
    }
  })
}

function onFiles(list: FileList | null | undefined): void {
  if (props.full) return
  if (list?.length) void upload(Array.from(list))
  if (fileInput.value) fileInput.value.value = ''
}
defineExpose({ duplicate, error, items, pick, orientation, upload })
</script>

<template>
  <!-- Never shorter than its drop area, search and a row of images: on a short
       screen, or with many chosen images, the window body scrolls instead of
       letting the library slide under the chosen list. -->
  <div ref="root" class="flex min-h-[22rem] flex-1 flex-col gap-3">
    <!-- Dropping works anywhere in the window; this area shows where, and its
         button is the way in for keyboard and touch. -->
    <div
      :class="[
        'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border-2 border-dashed px-4 py-2.5 transition-colors',
        dragging ? 'border-primary bg-primary/10' : 'border-accented',
        full && 'opacity-50',
      ]"
    >
      <UIcon class="text-highlighted size-5 shrink-0" name="i-lucide-image-up" />
      <div class="min-w-0 flex-1">
        <p class="text-sm font-medium text-highlighted">
          {{ full ? 'This field is full' : 'Drag images anywhere into this window' }}
        </p>
        <p class="text-muted text-xs">
          {{ bundle.extensions.toUpperCase().split(' ').join(', ') }}<template v-if="bundle.maxBytes">, up to {{ formatMediaBytes(bundle.maxBytes) }} each</template>
        </p>
      </div>
      <UButton
        color="neutral"
        :disabled="full"
        icon="i-lucide-upload"
        label="Choose files"
        :loading="uploading.length > 0"
        size="sm"
        variant="solid"
        @click="fileInput?.click()"
      />
      <input
        ref="fileInput"
        :accept="mediaAcceptList(bundle)"
        class="sr-only"
        multiple
        tabindex="-1"
        type="file"
        @change="onFiles(($event.target as HTMLInputElement).files)"
      >
    </div>

    <!-- While a file is dragged, the whole window says it takes it. The
         dialog is transformed, so `fixed` covers the dialog, not the page. -->
    <div
      v-if="dragging"
      aria-hidden="true"
      class="pointer-events-none fixed inset-2 z-10 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary bg-default/90"
    >
      <UIcon class="text-primary size-8" name="i-lucide-image-up" />
      <p class="text-base font-semibold text-highlighted">Drop to upload</p>
    </div>

    <div class="border-default border-t" />
    <h3 class="text-xs font-semibold uppercase tracking-wide text-muted">Media library</h3>
    <div class="flex flex-wrap gap-2">
      <UInput
        v-model="query"
        aria-label="Search the media library"
        class="min-w-48 flex-1"
        icon="i-lucide-search"
        placeholder="Search the library"
        type="search"
      />
      <USelect v-model="orientation" aria-label="Image orientation" class="w-36" :items="orientationOptions" />
    </div>

    <UAlert
      v-if="duplicate"
      :actions="[{ label: 'Use the existing image', color: 'neutral', variant: 'solid', onClick: () => pick(duplicate!) }]"
      color="warning"
      description="That image is already in the media library, so it was not uploaded again."
      icon="i-lucide-copy-check"
      :title="duplicate.name"
    />
    <UAlert v-if="error" color="error" :description="error" icon="i-lucide-circle-alert" />

    <div class="min-h-48 flex-1 space-y-3 overflow-y-auto p-1">
    <ul aria-label="Media library" class="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
      <li v-for="name in uploading" :key="`uploading-${name}`">
        <div class="bg-elevated flex aspect-square flex-col items-center justify-center gap-1 rounded-md p-2 text-center">
          <UIcon class="size-5 animate-spin" name="i-lucide-loader-circle" />
          <span class="text-muted line-clamp-2 text-xs">{{ name }}</span>
        </div>
      </li>
      <li v-for="item in items" :key="item.mid">
        <button
          :aria-pressed="chosen.includes(item.mid)"
          class="group block w-full text-start focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="full && !chosen.includes(item.mid)"
          type="button"
          @click="pick(item)"
        >
          <span
            :class="[
              'bg-elevated relative flex aspect-square items-center justify-center overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-default transition group-hover:ring-accented group-focus-visible:ring-primary',
              chosen.includes(item.mid) ? 'ring-primary' : 'ring-transparent',
            ]"
          >
            <img v-if="item.thumb" :alt="item.alt ?? ''" class="size-full object-cover" decoding="async" loading="lazy" :src="item.thumb">
            <UIcon v-else class="text-muted size-8" name="i-lucide-file" />
            <!-- An icon is a mask, so the badge's background is its own span. -->
            <span
              v-if="chosen.includes(item.mid)"
              class="bg-primary absolute end-1.5 top-1.5 flex size-6 items-center justify-center rounded-full shadow ring-2 ring-white"
            >
              <UIcon class="text-inverted size-4" name="i-lucide-check" />
            </span>
            <!-- Only a warning sits on the photo; the orientation is a quiet
                 caption under it, so the grid stays about the images. -->
            <UBadge
              v-if="item.bundle === bundle.id && !item.alt"
              class="absolute start-1.5 top-1.5 shadow"
              color="warning"
              icon="i-lucide-triangle-alert"
              label="No alt text"
              size="sm"
              variant="solid"
            />
          </span>
          <span class="mt-1.5 block truncate text-xs text-highlighted" :title="item.name">{{ item.name }}</span>
          <span v-if="item.orientation" class="text-muted flex items-center gap-1 text-[0.6875rem]">
            <UIcon class="size-3" :name="orientationIcon[item.orientation]" />{{ orientationLabel[item.orientation] }}
          </span>
        </button>
      </li>
    </ul>

    <p v-if="!loading && !items.length && !error" class="text-muted text-sm">No media matches.</p>
    <div v-if="loading" aria-label="Loading the media library" class="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
      <USkeleton v-for="index in 4" :key="index" class="aspect-square w-full" />
    </div>
    <UButton
      v-else-if="next !== null"
      block
      color="neutral"
      label="Load more"
      variant="ghost"
      @click="load(next)"
    />
    </div>
    <p aria-live="polite" class="sr-only">{{ announcement }}</p>
  </div>
</template>
