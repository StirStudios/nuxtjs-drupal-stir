<script setup lang="ts">
import { usePageRefresh } from '#stir/composables/usePageRefresh'
import { VueDraggable } from 'vue-draggable-plus'
import type { EditAction, MediaEditTarget, MediaFieldResponse, MediaLibraryItem } from '#stir/types'
import { getDrupalOrigin, toDrupalUrl } from '#stir/utils/drupalUrl'
import { entityMediaApiPath, mediaFieldAction, mediaFieldDescription, mediaFieldLimit, mediaFieldNoun } from '#stir/utils/mediaEditTarget'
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

const refreshRenderedPage = usePageRefresh()
const drupalOrigin = getDrupalOrigin(useRuntimeConfig().public)
// Drupal's own form for the rest of a media item: its name, file and fields.
const drupalEditUrl = (item: MediaLibraryItem) => toDrupalUrl(`/media/${item.mid}/edit`, drupalOrigin)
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
  footer: 'flex-col items-stretch gap-3',
}

// Drupal sends only the types this person may use: images, which can also be
// uploaded, and videos, which are chosen from the library. A field that takes
// several lists one type at a time.
const bundleId = ref(props.target.bundles[0]!.id)
const bundle = computed(() => props.target.bundles.find(type => type.id === bundleId.value) ?? props.target.bundles[0]!)
const bundleOptions = computed(() => props.target.bundles.map(type => ({ label: type.label, value: type.id })))
const bundleOf = (item: MediaLibraryItem) => props.target.bundles.find(type => type.id === item.bundle)
const noun = computed(() => mediaFieldNoun(props.target))
const nouns = computed(() => noun.value.many.charAt(0).toUpperCase() + noun.value.many.slice(1))
const uploads = computed(() => props.target.bundles.some(type => type.upload))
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
const isImage = (item: MediaLibraryItem) => bundleOf(item)?.kind === 'image'
// Only a changed or new image sends alt: an old image without alt must not
// block the rest of the field (Drupal applies the same rule).
const sendsAlt = (item: ChosenItem) => isImage(item) && (item.added || (item.alt ?? '') !== item.savedAlt)
const payload = () => items.value.map(item => sendsAlt(item) ? { mid: item.mid, alt: item.alt ?? '' } : { mid: item.mid })
const snapshot = () => JSON.stringify(payload())
const dirty = computed(() => snapshot() !== saved.value)
const missingAlt = computed(() =>
  items.value.find(item => bundleOf(item)?.altRequired && sendsAlt(item) && !item.alt?.trim()),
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
    error.value = editErrorMessage(cause, `Unable to load the ${noun.value.many}.`)
  }
  finally {
    loading.value = false
  }
}

function pick(item: MediaLibraryItem, altSuggested: boolean): void {
  const chosen: ChosenItem = { ...item, alt: item.alt ?? '', savedAlt: item.alt ?? '', added: true, altSuggested }

  selectedMid.value = item.mid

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

// The grid edits one image's alt text at a time, below it: the one picked, or
// first the one Save is waiting on.
const selectedMid = ref<number | null>(null)
const selected = computed(() =>
  items.value.find(item => item.mid === selectedMid.value) ?? missingAlt.value ?? items.value[0],
)
const altInput = useTemplateRef<{ inputRef?: HTMLInputElement }>('altInput')
const needsAlt = (item: ChosenItem) => isImage(item) && !item.alt?.trim()

async function select(item: ChosenItem): Promise<void> {
  selectedMid.value = item.mid
  await nextTick()
  altInput.value?.inputRef?.focus()
}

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
    await refreshRenderedPage()
    toast.add({ title: `${nouns.value} saved`, color: 'success', icon: 'i-lucide-circle-check' })
    open.value = false
    await focusEditAction(props.action)
  }
  catch (cause) {
    error.value = editErrorMessage(cause, `Unable to save the ${noun.value.many}.`)
  }
  finally {
    saving.value = false
  }
}

function handleOpen(value: boolean): void {
  open.value = value
  if (value) void load()
}
defineExpose({ dirty, error, handleOpen, items, load, missingAlt, move, pick, remove, save, select, selected })
</script>

<template>
  <EditActionButton :action="action" @open="handleOpen(true)" />

  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <ClientOnly>
      <UModal
        :description="mediaFieldDescription(limit, minimum, noun, uploads)"
        :open="open"
        :title="mediaFieldAction(target).title"
        :ui="modalUi"
        @update:open="handleOpen"
      >
        <template #body>
          <div v-if="loading" :aria-label="`Loading the ${noun.many}`" class="space-y-2">
            <USkeleton v-for="index in 2" :key="index" class="h-16 w-full" />
          </div>

          <!-- No scroll box of its own: with many images the window body
               scrolls, so no chosen image hides under the upload area. -->
          <section v-else aria-labelledby="media-edit-chosen" class="shrink-0 space-y-3 rounded-lg border border-default bg-elevated/50 p-3">
            <h3 id="media-edit-chosen" class="text-xs font-semibold uppercase tracking-wide text-muted">On the page<template v-if="items.length > 1"> ({{ items.length }})</template></h3>
            <p v-if="!items.length" class="text-muted text-sm">No {{ noun.many }} yet.</p>
            <UAlert
              v-else-if="items.length > limit"
              color="warning"
              :description="`This field takes ${limit === 1 ? `one ${noun.one}` : `${limit} ${noun.many}`} but holds ${items.length}. You can remove ${noun.many}, not add them.`"
              icon="i-lucide-eye-off"
              variant="subtle"
            />
            <UAlert
              v-else-if="items.length < minimum"
              color="info"
              :description="`This field needs at least ${minimum} ${noun.many}. Add ${minimum - items.length} more.`"
              icon="i-lucide-info"
              variant="subtle"
            />
            <!-- A one-image field shows just its image and alt text; a longer
                 one is a grid of tiles like the library, dragged into order. -->
            <VueDraggable
              v-if="!replaces"
              v-model="items"
              :animation="180"
              :aria-label="`${nouns} in page order`"
              class="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6"
              :delay="150"
              :delay-on-touch-only="true"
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
                tile
                @move="by => move(index, by)"
              >
                <EditMediaTile
                  :aria-label="needsAlt(item) ? `Alt text for ${item.name}, missing` : `Alt text for ${item.name}`"
                  :aria-pressed="selected?.mid === item.mid"
                  :item="item"
                  :missing-alt="needsAlt(item)"
                  :selected="selected?.mid === item.mid"
                  @click="select(item)"
                />
                <template #actions>
                  <div class="absolute end-1.5 top-1.5 flex gap-1">
                    <UButton
                      :aria-label="`Edit ${item.name} in Drupal (opens in a new tab)`"
                      class="shadow"
                      color="neutral"
                      icon="i-lucide-pencil"
                      size="xs"
                      target="_blank"
                      :to="drupalEditUrl(item)"
                      variant="solid"
                    />
                    <UButton
                      :aria-label="`Remove ${item.name}`"
                      class="shadow"
                      color="neutral"
                      :disabled="atMinimum"
                      icon="i-lucide-x"
                      size="xs"
                      :title="atMinimum ? `Needs at least ${minimum} ${minimum === 1 ? noun.one : noun.many}` : undefined"
                      variant="solid"
                      @click="remove(item.mid)"
                    />
                  </div>
                </template>
                <template #footer>
                  <span class="mt-1.5 block truncate text-xs text-highlighted" :title="item.name">{{ item.name }}</span>
                </template>
              </EditSortableItem>
            </VueDraggable>
            <!-- A one-item field shows the item it holds, which each pick
                 replaces, with Drupal's form for the rest of it. -->
            <div v-else-if="items[0]" class="flex items-center gap-3">
              <img v-if="items[0].thumb" alt="" class="h-16 w-24 shrink-0 rounded-md object-cover" decoding="async" :src="items[0].thumb">
              <span v-else class="bg-elevated flex h-16 w-24 shrink-0 items-center justify-center rounded-md">
                <UIcon class="text-muted size-6" name="i-lucide-file" />
              </span>
              <p class="min-w-0 flex-1 truncate text-sm font-medium text-highlighted" :title="items[0].name">{{ items[0].name }}</p>
              <UButton
                :aria-label="`Edit ${items[0].name} in Drupal (opens in a new tab)`"
                color="neutral"
                icon="i-lucide-pencil"
                size="xs"
                target="_blank"
                :to="drupalEditUrl(items[0])"
                variant="ghost"
              />
            </div>
            <p aria-live="polite" class="sr-only">{{ announcement }}</p>
          </section>

          <USelect
            v-if="!loading && bundleOptions.length > 1"
            v-model="bundleId"
            aria-label="Media type to choose from"
            class="w-48 shrink-0"
            :items="bundleOptions"
          />
          <EditMediaLibrary
            v-if="!loading"
            :key="bundle.id"
            :bundle="bundle"
            :chosen="items.map(item => item.mid)"
            :full="full"
            @pick="pick"
          />

          <UAlert v-if="error" color="error" :description="error" icon="i-lucide-circle-alert" />
        </template>

        <template #footer>
          <!-- An image's alt text sits by Save, wherever the body is scrolled.
               A one-item field shows its image above, so only the field is here;
               in a longer one the picked tile is named beside it. Videos have
               no alt text, so they need nothing here. -->
          <div v-if="selected && isImage(selected)" class="flex w-full items-start gap-3">
            <img v-if="!replaces && selected.thumb" alt="" class="size-14 shrink-0 rounded-md object-cover" decoding="async" :src="selected.thumb">
            <div class="min-w-0 flex-1 space-y-1">
              <p v-if="!replaces" class="truncate text-sm font-medium text-highlighted">{{ selected.name }}</p>
              <UFormField
                :help="selected.altSuggested ? 'Suggested automatically. Check it describes the image.' : undefined"
                :label="replaces ? `Alt text for ${selected.name}` : 'Alt text'"
                :required="Boolean(bundleOf(selected)?.altRequired) && sendsAlt(selected)"
                size="sm"
              >
                <UInput
                  ref="altInput"
                  v-model="selected.alt"
                  class="w-full"
                  :maxlength="512"
                  placeholder="Describe the image; used everywhere it appears"
                  size="sm"
                  @update:model-value="selected.altSuggested = false"
                />
              </UFormField>
            </div>
          </div>
          <div class="flex w-full items-center justify-end gap-2">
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
          </div>
        </template>
      </UModal>
    </ClientOnly>
  </UTheme>
</template>
