<script setup lang="ts">
import { refDebounced } from '@vueuse/core'
import type { MediaEditBundle, MediaLibraryItem, MediaLibraryPage, MediaUploadDuplicate, MediaUploadResponse } from '#stir/types'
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
const items = ref<MediaLibraryItem[]>([])
const next = ref<number | null>(null)
const loading = ref(false)
const error = ref('')
const uploading = ref<string[]>([])
const duplicate = ref<MediaLibraryItem | null>(null)
const announcement = ref('')
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')

async function load(page = 0): Promise<void> {
  loading.value = true
  error.value = ''

  try {
    const result = await $fetch<MediaLibraryPage>('/api/media/library', {
      query: { bundle: props.bundle.id, page, ...(debouncedQuery.value ? { q: debouncedQuery.value } : {}) },
    })

    items.value = page === 0 ? result.items : [...items.value, ...result.items]
    next.value = result.next
    announcement.value = `${items.value.length} ${items.value.length === 1 ? 'item' : 'items'} shown.`
  }
  catch (cause) {
    error.value = editErrorMessage(cause, 'Unable to load the media library.')
  }
  finally {
    loading.value = false
  }
}

watch(debouncedQuery, () => load(0), { immediate: true })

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

function onFiles(list: FileList | null | undefined): void {
  if (list?.length) void upload(Array.from(list))
  if (fileInput.value) fileInput.value.value = ''
}
defineExpose({ duplicate, error, items, pick, upload })
</script>

<template>
  <div
    class="space-y-3"
    @dragover.prevent
    @drop.prevent="onFiles($event.dataTransfer?.files)"
  >
    <div class="flex flex-wrap items-end gap-2">
      <UFormField class="min-w-48 flex-1" label="Search the media library">
        <UInput v-model="query" class="w-full" icon="i-lucide-search" placeholder="Image name" type="search" />
      </UFormField>
      <UButton
        color="neutral"
        :disabled="full"
        icon="i-lucide-upload"
        label="Upload"
        :loading="uploading.length > 0"
        variant="outline"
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
    <p class="text-muted text-xs">
      {{ bundle.extensions.split(' ').join(', ') }}<template v-if="bundle.maxBytes">, up to {{ formatMediaBytes(bundle.maxBytes) }}</template>. You can also drop files here.
    </p>

    <UAlert
      v-if="duplicate"
      :actions="[{ label: 'Use the existing image', color: 'neutral', variant: 'solid', onClick: () => pick(duplicate!) }]"
      color="warning"
      description="That image is already in the media library, so it was not uploaded again."
      icon="i-lucide-copy-check"
      :title="duplicate.name"
    />
    <UAlert v-if="error" color="error" :description="error" icon="i-lucide-circle-alert" />

    <ul aria-label="Media library" class="grid grid-cols-3 gap-2 sm:grid-cols-4">
      <li v-for="name in uploading" :key="`uploading-${name}`">
        <div class="bg-elevated flex aspect-square flex-col items-center justify-center gap-1 rounded-md p-2 text-center">
          <UIcon class="size-5 animate-spin" name="i-lucide-loader-circle" />
          <span class="text-muted line-clamp-2 text-xs">{{ name }}</span>
        </div>
      </li>
      <li v-for="item in items" :key="item.mid">
        <button
          :aria-pressed="chosen.includes(item.mid)"
          :class="[
            'group relative flex aspect-square items-center justify-center bg-elevated w-full overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-default focus-visible:outline-none focus-visible:ring-primary',
            chosen.includes(item.mid) ? 'ring-primary' : 'ring-transparent',
          ]"
          :disabled="full && !chosen.includes(item.mid)"
          type="button"
          @click="pick(item)"
        >
          <img v-if="item.thumb" :alt="item.alt ?? ''" class="size-full object-cover" loading="lazy" :src="item.thumb">
          <UIcon v-else class="text-muted size-8" name="i-lucide-file" />
          <span class="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-0.5 text-start text-xs text-white">{{ item.name }}</span>
          <UIcon
            v-if="chosen.includes(item.mid)"
            class="text-primary absolute end-1 top-1 size-5 rounded-full bg-white"
            name="i-lucide-circle-check"
          />
        </button>
      </li>
    </ul>

    <p v-if="!loading && !items.length && !error" class="text-muted text-sm">No media matches.</p>
    <div v-if="loading" aria-label="Loading the media library" class="grid grid-cols-3 gap-2 sm:grid-cols-4">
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
    <p aria-live="polite" class="sr-only">{{ announcement }}</p>
  </div>
</template>
