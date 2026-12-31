<script setup lang="ts">
import { usePageRefresh } from '#stir/composables/usePageRefresh'
import { VueDraggable } from 'vue-draggable-plus'
import type { EditAction, ViewItemOrderItem, ViewItemOrderResponse } from '#stir/types'
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'
import { editErrorMessage } from '../../utils/editErrorMessage'
import { focusEditAction } from '../../utils/editActionFocus'

useAdminUiStyles()

const props = defineProps<{
  action: EditAction
}>()

const refreshRenderedPage = usePageRefresh()
const toast = useToast()
const open = ref(false)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const announcement = ref('')
const contract = ref<ViewItemOrderResponse | null>(null)
const items = ref<ViewItemOrderItem[]>([])
const newItems = ref<'first' | 'last' | null>('last')
const newItemOptions = [
  { label: 'At the end', value: 'last' },
  { label: 'At the start', value: 'first' },
]
const modalUi = {
  // As wide as the media editor: the items are tiles, as in its library.
  content: `${adminUiTheme.modal.content} w-[calc(100vw-2rem)] max-w-2xl lg:max-w-4xl`,
  body: 'space-y-4',
  footer: 'flex-wrap justify-between gap-2',
}

const endpoint = computed(() => `/api/paragraph/${props.action.paragraphId}/item-order`)
const dirty = computed(() => {
  const saved = contract.value

  if (!saved) return false

  return newItems.value !== saved.newItems
    || items.value.some((item, index) => item.id !== saved.items[index]?.id)
})

function accept(response: ViewItemOrderResponse): void {
  contract.value = response
  items.value = [...response.items]
  newItems.value = response.newItems
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  announcement.value = ''

  try {
    accept(await $fetch<ViewItemOrderResponse>(endpoint.value))
  }
  catch (cause) {
    error.value = editErrorMessage(cause, 'Unable to load the items.')
  }
  finally {
    loading.value = false
  }
}

function move(index: number, direction: -1 | 1): void {
  const target = index + direction
  const item = items.value[index]

  if (!item || target < 0 || target >= items.value.length) return
  items.value.splice(target, 0, items.value.splice(index, 1)[0]!)
  announcement.value = `${item.label} moved to position ${target + 1} of ${items.value.length}.`
}

async function save(ids: number[]): Promise<void> {
  if (saving.value || !contract.value) return

  saving.value = true
  error.value = ''

  try {
    const response = await $fetch<ViewItemOrderResponse>(endpoint.value, {
      method: 'POST',
      body: { ids, revisionId: contract.value.revisionId, ...(newItems.value ? { newItems: newItems.value } : {}) },
    })

    accept(response)
    await refreshRenderedPage()
    toast.add({
      title: ids.length ? 'Order saved' : 'Order reset',
      color: 'success',
      icon: 'i-lucide-circle-check',
    })
    open.value = false
    await focusEditAction(props.action)
  }
  catch (cause) {
    error.value = editErrorMessage(cause, 'Unable to save the order.')
  }
  finally {
    saving.value = false
  }
}

function handleOpen(value: boolean): void {
  open.value = value
  if (value) void load()
}
defineExpose({ dirty, handleOpen, items, load, move, save })
</script>

<template>
  <EditActionButton :action="action" @open="handleOpen(true)" />

  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <ClientOnly>
      <UModal
        description="Drag the items, or use the move buttons, then save."
        :open="open"
        scrollable
        title="Reorder items"
        :ui="modalUi"
        @update:open="handleOpen"
      >
        <template #body>
          <div v-if="loading" aria-label="Loading the items" class="space-y-2">
            <USkeleton v-for="index in 5" :key="index" class="h-12 w-full" />
          </div>

          <template v-else-if="contract?.orderable">
            <!-- The media editor's tiles: an item's picture, or its name when
                 it has none, captioned beneath when it has a picture. -->
            <VueDraggable
              v-model="items"
              :animation="180"
              aria-label="Items in display order"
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
                :key="item.id"
                :first="index === 0"
                :label="item.label"
                :last="index === items.length - 1"
                tile
                @move="direction => move(index, direction)"
              >
                <EditMediaTile fallback="name" :item="{ thumb: item.image, name: item.label }" tag="div" />
                <template v-if="item.image" #footer>
                  <span class="mt-1.5 block truncate text-xs text-highlighted" :title="item.label">{{ item.label }}</span>
                </template>
              </EditSortableItem>
            </VueDraggable>

            <UFormField v-if="newItems" label="New items appear">
              <URadioGroup
                v-model="newItems"
                :items="newItemOptions"
                orientation="horizontal"
              />
            </UFormField>
          </template>

          <p v-else-if="contract" class="text-muted text-sm">
            {{ contract.reason || 'This list cannot be reordered here.' }}
          </p>

          <p aria-live="polite" class="sr-only">{{ announcement }}</p>
          <UAlert v-if="error" color="error" :description="error" icon="i-lucide-circle-alert" />
        </template>

        <template #footer>
          <UButton
            v-if="contract?.orderable && contract.customized"
            color="neutral"
            icon="i-lucide-rotate-ccw"
            label="Reset to default order"
            :loading="saving"
            variant="ghost"
            @click="save([])"
          />
          <span v-else />
          <div class="ms-auto flex items-center gap-2">
            <UButton color="neutral" label="Cancel" variant="outline" @click="handleOpen(false)" />
            <UButton
              v-if="contract?.orderable"
              color="neutral"
              :disabled="!dirty"
              icon="i-lucide-save"
              label="Save order"
              :loading="saving"
              variant="solid"
              @click="save(items.map(item => item.id))"
            />
          </div>
        </template>
      </UModal>
    </ClientOnly>
  </UTheme>
</template>
