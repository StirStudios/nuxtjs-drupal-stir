<script setup lang="ts">
import type { DateEditItem, DateEditResponse, DateEditTarget } from '#stir/types'
import { dateEditApiPath } from '#stir/utils/dateEditTarget'
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'
import { editErrorMessage } from '../../utils/editErrorMessage'
import { focusWhenReady } from '../../utils/editActionFocus'
import { pageRefreshKey, type PageRefresh } from '#stir/utils/pageRefresh'

useAdminUiStyles()

const props = withDefaults(defineProps<{
  editTarget: DateEditTarget
  label?: string
}>(), { label: 'date' })

const emit = defineEmits<{
  cancel: []
  saved: []
}>()

// What the inputs hold: dates only for an all-day item, else date and time.
type Row = { start: string, end: string, allDay: boolean, timezone?: string }

const endpoint = computed(() => dateEditApiPath(props.editTarget))
const contract = ref<DateEditResponse | null>(null)
const rows = ref<Row[]>([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const panel = useTemplateRef<HTMLElement>('panel')
const refreshPage = inject<PageRefresh | null>(pageRefreshKey, null)
// The block EditableDate marks, found again after the refresh renders it anew.
const hostSelector = computed(() => `[data-date-edit="${CSS.escape(`${props.editTarget.entityType}/${props.editTarget.entityId}/${props.editTarget.fieldName}`)}"]`)

const canAdd = computed(() => {
  const limit = contract.value?.cardinality ?? 1

  return limit === -1 || rows.value.length < limit
})
const canRemove = computed(() => !contract.value?.required || rows.value.length > 1)

const datePart = (value: string) => value.slice(0, 10)

function toRow(item: DateEditItem): Row {
  // An end equal to the start means no end time, so the end box stays empty.
  const end = item.end === item.start ? '' : item.end

  return {
    start: item.allDay ? datePart(item.start) : item.start,
    end: item.allDay ? datePart(end) : end,
    allDay: item.allDay,
    timezone: item.timezone,
  }
}

function toItem(row: Row): DateEditItem {
  const start = row.allDay ? `${datePart(row.start)}T00:00` : row.start
  const end = row.end ? (row.allDay ? `${datePart(row.end)}T23:59` : row.end) : start

  return { start, end, allDay: row.allDay, ...(row.timezone ? { timezone: row.timezone } : {}) }
}

function setAllDay(row: Row, allDay: boolean): void {
  row.allDay = allDay
  row.start = allDay ? datePart(row.start) : (row.start ? `${datePart(row.start)}T09:00` : '')
  row.end = row.end ? (allDay ? datePart(row.end) : `${datePart(row.end)}T10:00`) : ''
}

function addRow(): void {
  rows.value.push({ start: '', end: '', allDay: false, timezone: contract.value?.timezone })
}

async function load(): Promise<void> {
  try {
    contract.value = await $fetch<DateEditResponse>(endpoint.value)
    rows.value = contract.value.items.map(toRow)
    if (!rows.value.length) addRow()
  }
  catch (cause) {
    error.value = editErrorMessage(cause, 'Unable to load the dates.')
  }
  finally {
    loading.value = false
    await nextTick()
    panel.value?.querySelector<HTMLElement>('input')?.focus()
  }
}

async function save(): Promise<void> {
  if (saving.value || !contract.value) return

  const filled = rows.value.filter(row => row.start)

  saving.value = true
  error.value = ''

  try {
    await $fetch<DateEditResponse>(endpoint.value, {
      method: 'POST',
      body: { revisionId: contract.value.revisionId, items: filled.map(toItem) },
    })
    // Drupal returns no formatted text, so the page shows the new dates once
    // its data is fetched again; then focus goes back to the date's tab.
    await (refreshPage ? refreshPage() : refreshNuxtData())
    emit('saved')
    await focusWhenReady(`${hostSelector.value} > [data-admin-ui-controls] button`)
  }
  catch (cause) {
    error.value = editErrorMessage(cause, 'Unable to save the dates.')
  }
  finally {
    saving.value = false
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  // Inside a drawer, Escape closes only this editor.
  event.stopPropagation()
  emit('cancel')
}

onMounted(load)
defineExpose({ rows, save, load })
</script>

<template>
  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <div
      ref="panel"
      class="admin-ui admin-ui-scope admin-ui-panel max-w-full space-y-3 rounded-lg p-3"
      @keydown="onKeydown"
    >
      <LazyEditLoadingState v-if="loading" />

      <template v-else-if="contract">
        <fieldset
          v-for="(row, index) in rows"
          :key="index"
          class="space-y-2"
        >
          <legend class="sr-only">{{ rows.length > 1 ? `${label} ${index + 1}` : label }}</legend>
          <!-- A full date and time needs about 14rem, so the boxes wrap before
               they would cut it off. -->
          <div class="flex flex-wrap gap-2">
            <UFormField class="min-w-0 flex-1 basis-56" label="Start">
              <UInput v-model="row.start" class="w-full" :type="row.allDay ? 'date' : 'datetime-local'" />
            </UFormField>
            <UFormField class="min-w-0 flex-1 basis-56" label="End (optional)">
              <UInput v-model="row.end" class="w-full" :type="row.allDay ? 'date' : 'datetime-local'" />
            </UFormField>
          </div>
          <div class="flex items-center justify-between gap-2">
          <UCheckbox
            label="All day"
            :model-value="row.allDay"
            @update:model-value="value => setAllDay(row, value === true)"
          />
          <UButton
            v-if="canRemove"
            :aria-label="`Remove ${label} ${index + 1}`"
            color="neutral"
            icon="i-lucide-trash-2"
            size="sm"
            variant="ghost"
            @click="rows.splice(index, 1)"
          />
          </div>
        </fieldset>

        <UButton
          v-if="canAdd"
          color="neutral"
          icon="i-lucide-plus"
          :label="`Add ${label}`"
          size="sm"
          variant="ghost"
          @click="addRow"
        />
      </template>

      <p v-if="error" class="admin-ui-status-error text-sm" role="alert">{{ error }}</p>

      <div class="flex flex-wrap justify-end gap-2">
        <UButton color="neutral" icon="i-lucide-x" label="Cancel" size="sm" variant="soft" @click="emit('cancel')" />
        <UButton
          color="neutral"
          :disabled="!contract"
          icon="i-lucide-save"
          label="Save"
          :loading="saving"
          size="sm"
          variant="solid"
          @click="save"
        />
      </div>
    </div>
  </UTheme>
</template>
