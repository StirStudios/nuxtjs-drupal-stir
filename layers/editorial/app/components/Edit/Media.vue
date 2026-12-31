<script setup lang="ts">
import type { EditAction, MediaEditTarget, MediaFieldResponse, MediaLibraryItem } from '#stir/types'
import { entityMediaApiPath, mediaFieldLimit } from '#stir/utils/mediaEditTarget'
import { pageRefreshKey } from '#stir/utils/pageRefresh'
import type { PageRefresh } from '#stir/utils/pageRefresh'
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'
import { editErrorMessage } from '../../utils/editErrorMessage'

useAdminUiStyles()

const props = defineProps<{
  action: EditAction
  target: MediaEditTarget
}>()

interface ChosenItem extends MediaLibraryItem {
  /** Alt text as Drupal has it; editing alt changes the item everywhere. */
  savedAlt?: string
  added?: boolean
  altSuggested?: boolean
}

const refreshRenderedPage = inject<PageRefresh>(pageRefreshKey)
const toast = useToast()
const open = ref(false)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const items = ref<ChosenItem[]>([])
const saved = ref('')
const revisionId = ref<number | null>(null)
const modalUi = {
  content: `${adminUiTheme.modal.content} w-[calc(100vw-2rem)] max-w-2xl`,
  body: 'space-y-5',
  footer: 'justify-end gap-2',
}

// Phase 1 offers images; Drupal sends only the types this person may add.
const bundle = computed(() => props.target.bundles[0]!)
const limit = computed(() => mediaFieldLimit(props.target))
const single = computed(() => limit.value === 1)
const endpoint = computed(() => entityMediaApiPath(props.target))
const isImage = (item: MediaLibraryItem) => item.bundle === bundle.value.id
// Only a changed or new image sends alt: an old image without alt must not
// block the rest of the field (Drupal applies the same rule).
const sendsAlt = (item: ChosenItem) => isImage(item) && (item.added || (item.alt ?? '') !== item.savedAlt)
const payload = () => items.value.map(item => sendsAlt(item) ? { mid: item.mid, alt: item.alt ?? '' } : { mid: item.mid })
const snapshot = () => JSON.stringify(payload())
const dirty = computed(() => snapshot() !== saved.value)
const missingAlt = computed(() =>
  bundle.value.altRequired ? items.value.find(item => sendsAlt(item) && !item.alt?.trim()) : undefined,
)

function accept(response: MediaFieldResponse): void {
  items.value = response.items.map(item => ({ ...item, savedAlt: item.alt ?? '' }))
  revisionId.value = response.revisionId
  saved.value = snapshot()
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''

  try {
    accept(await $fetch<MediaFieldResponse>(endpoint.value))
  }
  catch (cause) {
    error.value = editErrorMessage(cause, 'Unable to load the images.')
  }
  finally {
    loading.value = false
  }
}

function pick(item: MediaLibraryItem, altSuggested: boolean): void {
  const chosen: ChosenItem = { ...item, alt: item.alt ?? '', savedAlt: item.alt ?? '', added: true, altSuggested }

  if (single.value) {
    items.value = [chosen]
  }
  else if (items.value.some(existing => existing.mid === item.mid)) {
    remove(item.mid)
  }
  else if (items.value.length < limit.value) {
    items.value = [...items.value, chosen]
  }
}

function remove(mid: number): void {
  items.value = items.value.filter(item => item.mid !== mid)
}

async function save(): Promise<void> {
  if (saving.value || missingAlt.value) return

  saving.value = true
  error.value = ''

  try {
    accept(await $fetch<MediaFieldResponse>(endpoint.value, {
      method: 'POST',
      body: { items: payload(), revisionId: revisionId.value },
    }))
    await refreshRenderedPage?.()
    toast.add({ title: 'Images saved', color: 'success', icon: 'i-lucide-circle-check' })
    open.value = false
  }
  catch (cause) {
    error.value = editErrorMessage(cause, 'Unable to save the images.')
  }
  finally {
    saving.value = false
  }
}

function handleOpen(value: boolean): void {
  open.value = value
  if (value) void load()
}
defineExpose({ dirty, handleOpen, items, pick, remove, save })
</script>

<template>
  <UTooltip :text="action.tooltip">
    <UButton
      :aria-label="action.ariaLabel"
      color="neutral"
      :icon="action.icon"
      :ui="{ base: action.buttonClass }"
      :variant="action.variant"
      @click.stop="handleOpen(true)"
    >
      <span class="sr-only">{{ action.ariaLabel }}</span>
    </UButton>
  </UTooltip>

  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <ClientOnly>
      <UModal
        :description="single ? 'Upload an image or choose one from the library.' : 'Upload images or choose them from the library.'"
        :open="open"
        scrollable
        :title="single ? 'Change image' : 'Change images'"
        :ui="modalUi"
        @update:open="handleOpen"
      >
        <template #body>
          <div v-if="loading" aria-label="Loading the images" class="space-y-2">
            <USkeleton v-for="index in 2" :key="index" class="h-16 w-full" />
          </div>

          <section v-else aria-labelledby="media-edit-chosen" class="space-y-2">
            <h3 id="media-edit-chosen" class="text-sm font-semibold text-highlighted">On the page</h3>
            <p v-if="!items.length" class="text-muted text-sm">No images yet.</p>
            <ol class="space-y-2">
              <li v-for="item in items" :key="item.mid" class="flex items-start gap-3">
                <img v-if="item.thumb" alt="" class="size-16 shrink-0 rounded-sm object-cover" :src="item.thumb">
                <span v-else class="bg-elevated flex size-16 shrink-0 items-center justify-center rounded-sm">
                  <UIcon class="text-muted size-6" name="i-lucide-file" />
                </span>
                <p v-if="!isImage(item)" class="flex-1 self-center truncate text-sm">{{ item.name }}</p>
                <UFormField
                  v-else
                  class="flex-1"
                  :help="item.altSuggested ? 'Suggested automatically. Check it describes the image.' : 'Changes this image\'s alt text everywhere it is used.'"
                  :label="`Alt text for ${item.name}`"
                  :required="bundle.altRequired && sendsAlt(item)"
                >
                  <UInput v-model="item.alt" class="w-full" @update:model-value="item.altSuggested = false" />
                </UFormField>
                <UButton
                  v-if="!single"
                  :aria-label="`Remove ${item.name}`"
                  class="mt-6"
                  color="neutral"
                  icon="i-lucide-x"
                  variant="ghost"
                  @click="remove(item.mid)"
                />
              </li>
            </ol>
          </section>

          <EditMediaLibrary
            v-if="!loading"
            :bundle="bundle"
            :chosen="items.map(item => item.mid)"
            :full="!single && items.length >= limit"
            @pick="pick"
          />

          <UAlert v-if="error" color="error" :description="error" icon="i-lucide-circle-alert" />
        </template>

        <template #footer>
          <p v-if="missingAlt" class="text-muted me-auto text-sm">Add alt text for {{ missingAlt.name }}.</p>
          <UButton color="neutral" label="Cancel" variant="outline" @click="handleOpen(false)" />
          <UButton
            color="neutral"
            :disabled="!dirty || Boolean(missingAlt)"
            icon="i-lucide-save"
            label="Save"
            :loading="saving"
            variant="solid"
            @click="save"
          />
        </template>
      </UModal>
    </ClientOnly>
  </UTheme>
</template>
