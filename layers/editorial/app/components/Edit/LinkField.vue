<script setup lang="ts">
import type { LinkEditItem, LinkEditResponse, LinkEditTarget, LinkSearchResponse } from '#stir/types'
import { fieldEditId } from '#stir/utils/dateEditTarget'
import { linkEditApiPath } from '#stir/utils/linkEditTarget'
import { useDebounceFn } from '@vueuse/core'
import { editErrorMessage } from '../../utils/editErrorMessage'

useAdminUiStyles()

const props = withDefaults(defineProps<{
  editTarget: LinkEditTarget
  label?: string
  /** The block shows a file instead of its link, so only the text is offered. */
  textOnly?: boolean
}>(), { label: 'link', textOnly: false })

const emit = defineEmits<{
  cancel: []
  saved: []
}>()

// The address box holds a page from search, a pasted address, or the stored
// link, sent back unchanged when untouched.
type Address = { uri: string, label: string }
type Row = { title: string, address: Address | undefined }

const endpoint = computed(() => linkEditApiPath(props.editTarget))
const contract = ref<LinkEditResponse | null>(null)
const rows = ref<Row[]>([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const searchTerm = ref('')
const searching = ref(false)
const results = ref<Address[]>([])
const afterSave = useFieldSave(() => fieldEditId(props.editTarget))

const titleMode = computed(() => contract.value?.titleMode ?? props.editTarget.titleMode)
const linkType = computed(() => contract.value?.linkType ?? props.editTarget.linkType)
const canSearch = computed(() => linkType.value !== 'external')
const addressHelp = computed(() => ({
  internal: 'Search for a page, or type a path such as /about.',
  external: 'Type a full address, such as https://example.com.',
  both: 'Search for a page, or type an address.',
}[linkType.value]))
const canAdd = computed(() => {
  const limit = contract.value?.cardinality ?? 1

  return !props.textOnly && (limit === -1 || rows.value.length < limit)
})
const canRemove = computed(() => !props.textOnly && (!contract.value?.required || rows.value.length > 1))

function toRow(item: LinkEditItem): Row {
  return { title: item.title, address: { uri: item.uri, label: item.label || item.uri } }
}

const search = useDebounceFn(async (q: string) => {
  if (!canSearch.value || q.trim().length < 2) {
    results.value = []
    return
  }
  searching.value = true
  try {
    const answer = await $fetch<LinkSearchResponse>('/api/link-search', { query: { q } })

    // An exact title match comes first; Drupal's order is kept otherwise.
    const exact = (label: string) => label.trim().toLowerCase() === q.trim().toLowerCase() ? 0 : 1

    results.value = answer.items
      .map(item => ({ uri: item.uri, label: item.label }))
      .sort((a, b) => exact(a.label) - exact(b.label))
  }
  catch {
    results.value = []
  }
  finally {
    searching.value = false
  }
}, 250)

watch(searchTerm, search)

// While searching only the matches show; otherwise the current address.
function itemsFor(row: Row): Address[] {
  if (searchTerm.value.trim()) return results.value

  return row.address ? [row.address] : []
}

const menuOpen = ref(false)
// Saving with no address removes the block's link, and with it the button.
const clearsLink = computed(() => !props.textOnly && rows.value.every(row => !row.address?.uri))

// A typed address goes to Drupal as it is; Drupal stores /about as internal
// and words its refusal of anything it cannot use.
function useTyped(row: Row, typed: string): void {
  const uri = typed.trim()

  if (uri) row.address = { uri, label: uri }
}

async function load(): Promise<void> {
  try {
    contract.value = await $fetch<LinkEditResponse>(endpoint.value)
    rows.value = contract.value.items.map(toRow)
    if (!rows.value.length) rows.value.push({ title: '', address: undefined })
  }
  catch (cause) {
    error.value = editErrorMessage(cause, 'Unable to load the link.')
  }
  finally {
    loading.value = false
  }
}

async function save(): Promise<void> {
  if (saving.value || !contract.value) return

  saving.value = true
  error.value = ''

  try {
    // To clear a link, its row is left out.
    const items = rows.value
      .filter(row => row.address?.uri)
      .map(row => ({ uri: row.address!.uri, title: titleMode.value === 'disabled' ? '' : row.title.trim() }))

    await $fetch<LinkEditResponse>(endpoint.value, {
      method: 'POST',
      body: { revisionId: contract.value.revisionId, items },
    })
    await afterSave(() => emit('saved'))
  }
  catch (cause) {
    menuOpen.value = false
    error.value = editErrorMessage(cause, 'Unable to save the link.')
  }
  finally {
    saving.value = false
  }
}

onMounted(load)
defineExpose({ rows, save, load, useTyped })
</script>

<template>
  <EditFieldPanel
    :error="error"
    :loading="loading"
    :ready="Boolean(contract)"
    :saving="saving"
    @cancel="emit('cancel')"
    @save="save"
  >
    <p v-if="textOnly" class="text-muted text-sm">
      This button opens its file, so only its text is changed here.
    </p>

    <fieldset
      v-for="(row, index) in rows"
      :key="index"
      class="space-y-2"
    >
      <legend class="sr-only">{{ rows.length > 1 ? `${label} ${index + 1}` : label }}</legend>
      <UFormField
        v-if="titleMode !== 'disabled'"
        label="Text"
        :required="titleMode === 'required'"
      >
        <UInput v-model="row.title" class="w-full" />
      </UFormField>
      <UFormField v-if="!textOnly" :help="addressHelp" label="Link">
        <UInputMenu
          v-model="row.address"
          v-model:open="menuOpen"
          v-model:search-term="searchTerm"
          by="uri"
          class="w-full"
          create-item="always"
          ignore-filter
          :items="itemsFor(row)"
          :loading="searching"
          :trailing-icon="canSearch ? undefined : false"
          @create="typed => useTyped(row, typed)"
        >
          <template #create-item-label="{ item }">Use “{{ item }}”</template>
          <template #empty>{{ canSearch ? 'Type to search pages.' : 'Type an address.' }}</template>
        </UInputMenu>
      </UFormField>
      <div v-if="canRemove" class="flex justify-end">
        <UButton
          :aria-label="`Remove ${label} ${index + 1}`"
          color="neutral"
          icon="i-lucide-trash-2"
          size="sm"
          variant="ghost"
          @click="rows.splice(index, 1)"
        />
      </div>
    </fieldset>

    <p v-if="clearsLink" class="text-muted text-sm">
      Saved with no link, it disappears from the page; add one back in the full form.
    </p>

    <UButton
      v-if="canAdd"
      color="neutral"
      icon="i-lucide-plus"
      :label="`Add ${label}`"
      size="sm"
      variant="ghost"
      @click="rows.push({ title: '', address: undefined })"
    />
  </EditFieldPanel>
</template>
