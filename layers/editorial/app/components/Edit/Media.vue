<script setup lang="ts">
import { VueDraggable } from 'vue-draggable-plus'
import type { EditAction, MediaEditTarget, MediaFieldResponse, MediaLibraryItem } from '#stir/types'
import { entityMediaApiPath, mediaFieldDescription, mediaFieldLimit } from '#stir/utils/mediaEditTarget'
import { pageRefreshKey } from '#stir/utils/pageRefresh'
import type { PageRefresh } from '#stir/utils/pageRefresh'
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'
import { editErrorMessage } from '../../utils/editErrorMessage'
import { focusEditAction } from '../../utils/editActionFocus'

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
  content: `${adminUiTheme.modal.content} w-[calc(100vw-2rem)] max-w-2xl lg:max-w-4xl`,
  // Header and footer stay on screen. The library grid scrolls by itself;
  // on a short screen, where the grid would get too little room, the body does.
  body: 'flex min-h-0 flex-col gap-4 overflow-y-auto',
  footer: 'justify-end gap-2',
}

// Phase 1 offers images; Drupal sends only the types this person may add.
const bundle = computed(() => props.target.bundles[0]!)
const limit = computed(() => mediaFieldLimit(props.target))
// Below the minimum an image can be swapped or added but not removed; a field
// that already holds fewer keeps them (the reverse of the limit rule).
const minimum = computed(() => props.target.minimum ?? 0)
const atMinimum = computed(() => items.value.length <= minimum.value)
const single = computed(() => limit.value === 1)
// A one-image field swaps its image on each pick. One that already holds more
// than its limit (a Hero whose card shows the first and page the last) keeps
// them all: editors may remove images there, never add, and nothing is cut.
const replaces = computed(() => single.value && items.value.length <= 1)
const full = computed(() => !replaces.value && items.value.length >= limit.value)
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

  if (replaces.value) {
    items.value = [chosen]
  }
  else if (items.value.some(existing => existing.mid === item.mid)) {
    remove(item.mid)
  }
  else if (items.value.length < limit.value) {
    items.value = [...items.value, chosen]
  }
}

const announcement = ref('')

// The order here is the order on the page; Save sends it as it stands.
function move(index: number, by: -1 | 1): void {
  const next = [...items.value]
  const [item] = next.splice(index, 1)

  next.splice(index + by, 0, item!)
  items.value = next
  announcement.value = `${item!.name} moved to position ${index + by + 1} of ${next.length}.`
}

function remove(mid: number): void {
  if (atMinimum.value) return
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
    await focusEditAction(props.action)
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
defineExpose({ dirty, error, handleOpen, items, load, missingAlt, move, pick, remove, save })
</script>

<template>
  <EditActionButton :action="action" @open="handleOpen(true)" />

  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <ClientOnly>
      <UModal
        :description="mediaFieldDescription(limit, minimum)"
        :open="open"
        :title="single ? 'Change image' : 'Change images'"
        :ui="modalUi"
        @update:open="handleOpen"
      >
        <template #body>
          <div v-if="loading" aria-label="Loading the images" class="space-y-2">
            <USkeleton v-for="index in 2" :key="index" class="h-16 w-full" />
          </div>

          <!-- No scroll box of its own: with many images the window body
               scrolls, so no chosen image hides under the upload area. -->
          <section v-else aria-labelledby="media-edit-chosen" class="shrink-0 space-y-3 rounded-lg border border-default bg-elevated/50 p-3">
            <h3 id="media-edit-chosen" class="text-xs font-semibold uppercase tracking-wide text-muted">On the page<template v-if="items.length > 1"> ({{ items.length }})</template></h3>
            <p v-if="!items.length" class="text-muted text-sm">No images yet.</p>
            <UAlert
              v-else-if="items.length > limit"
              color="warning"
              :description="`This field takes ${limit === 1 ? 'one image' : `${limit} images`} but holds ${items.length}. You can remove images, not add them.`"
              icon="i-lucide-eye-off"
              variant="subtle"
            />
            <UAlert
              v-else-if="items.length < minimum"
              color="info"
              :description="`This field needs at least ${minimum} images. Add ${minimum - items.length} more.`"
              icon="i-lucide-info"
              variant="subtle"
            />
            <VueDraggable
              v-model="items"
              :animation="180"
              aria-label="Images in page order"
              class="flex flex-col gap-2"
              ghost-class="layout-drag-ghost"
              handle=".layout-drag-handle"
              tag="ol"
              @end="announcement = 'Order changed.'"
            >
              <EditSortableItem
                v-for="(item, index) in items"
                :key="item.mid"
                :first="index === 0"
                :label="item.name"
                :last="index === items.length - 1"
                @move="by => move(index, by)"
              >
                <img v-if="item.thumb" alt="" class="size-14 shrink-0 self-start rounded-md object-cover" decoding="async" :src="item.thumb">
                <span v-else class="bg-elevated flex size-14 shrink-0 items-center justify-center self-start rounded-md">
                  <UIcon class="text-muted size-6" name="i-lucide-file" />
                </span>
                <div class="min-w-0 flex-1 space-y-1">
                  <p class="truncate text-sm font-medium text-highlighted">{{ item.name }}</p>
                  <UFormField
                    v-if="isImage(item)"
                    :help="item.altSuggested ? 'Suggested automatically. Check it describes the image.' : undefined"
                    label="Alt text"
                    :required="bundle.altRequired && sendsAlt(item)"
                    size="sm"
                  >
                    <UInput
                      v-model="item.alt"
                      class="w-full"
                      :maxlength="512"
                      placeholder="Describe the image; used everywhere it appears"
                      size="sm"
                      @update:model-value="item.altSuggested = false"
                    />
                  </UFormField>
                </div>
                <template #actions>
                  <UButton
                    v-if="!replaces"
                    :aria-label="`Remove ${item.name}`"
                    color="neutral"
                    :disabled="atMinimum"
                    icon="i-lucide-x"
                    :title="atMinimum ? `Needs at least ${minimum} ${minimum === 1 ? 'image' : 'images'}` : undefined"
                    variant="ghost"
                    @click="remove(item.mid)"
                  />
                </template>
              </EditSortableItem>
            </VueDraggable>
            <p aria-live="polite" class="sr-only">{{ announcement }}</p>
          </section>

          <EditMediaLibrary
            v-if="!loading"
            :bundle="bundle"
            :chosen="items.map(item => item.mid)"
            :full="full"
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
