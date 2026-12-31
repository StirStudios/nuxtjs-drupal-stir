<script setup lang="ts">
import { useEventListener, useWindowScroll } from '@vueuse/core'
import { linkAttributes, paragraphTextStarterKit, useParagraphTextEditor } from '../../composables/useParagraphTextEditor'
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'
import { editorNestedDragHandleOptions } from '../../utils/editorDragHandle'
import { normalizeEditorHtmlForSave } from '../../utils/normalizeEditorHtmlForSave'
import type { FormattedTextEditTarget } from '#stir/types'
import { headingTextForEditing, headingTextForSave } from '../../utils/headingText'
import { formattedTextApiPath } from '#stir/utils/formattedTextEditTarget'
import { editErrorMessage } from '../../utils/editErrorMessage'

useAdminUiStyles()

const props = defineProps<{
  editTarget: FormattedTextEditTarget
  sourceText: string
  /** The revision the text was read from; left out, Drupal checks nothing. */
  revisionId?: number | null
  classes?: string
  label?: string
}>()

const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'saved', value: string): void
}>()

const isEditing = ref(true)
const isSaving = ref(false)
const saveError = ref('')
const revisionId = ref(props.revisionId)
const editPanelRef = ref<HTMLElement | null>(null)
const { y } = useWindowScroll()

const sourceTextRef = computed(() => props.sourceText)
const isHeading = computed(() => props.editTarget.editorMode === 'heading')
// Headings are short too: one line, saved with Enter, level kept.
const isLine = computed(() => isHeading.value || props.editTarget.editorMode === 'line')
const isPlainText = computed(() => isLine.value || props.editTarget.editorMode === 'plain')
const fieldLabel = computed(() => `Edit ${props.label || (isHeading.value ? 'heading' : 'text')}`)
const plainTextValue = ref(isHeading.value ? headingTextForEditing(props.sourceText) : props.sourceText)

// A one-line value stays one line, even when a paste brings line breaks.
watch(plainTextValue, (value) => {
  if (isLine.value && /[\r\n]/.test(value)) plainTextValue.value = value.replace(/\s*[\r\n]+\s*/g, ' ')
})
const toolbarClass = 'admin-ui-toolbar sticky top-0 z-10 mb-2 px-2 py-2'
const shouldShowBubbleToolbar = (payload: {
  view: { hasFocus: () => boolean }
  state: { selection: { empty: boolean } }
}) => {
  return payload.view.hasFocus() && payload.state.selection.empty === false
}
const {
  linkRequest,
  bubbleToolbarItems,
  customHandlers,
  editorUi,
  editorValue,
  extensions,
  fixedToolbarItems,
  suggestionItems,
  syncEditorBuffers,
} = useParagraphTextEditor(sourceTextRef)

function resetEditMessages(): void {
  saveError.value = ''
}

function closeEditor(event: 'cancel' | 'saved', value = ''): void {
  isEditing.value = false

  if (event === 'saved') {
    emit('saved', value)

    return
  }

  emit(event)
}

async function saveInline() {
  if (isSaving.value) return

  const valueToSave = isPlainText.value
    ? isHeading.value ? headingTextForSave(sourceTextRef.value, plainTextValue.value) : plainTextValue.value
    : normalizeEditorHtmlForSave(editorValue.value)

  isSaving.value = true
  resetEditMessages()

  try {
    const response = await $fetch<{ ok: boolean; message?: string; revisionId?: number | null }>(
      formattedTextApiPath(props.editTarget),
      {
        method: 'POST',
        body: {
          text: valueToSave,
          ...(revisionId.value !== undefined ? { revisionId: revisionId.value } : {}),
        },
      },
    )

    if (response?.ok !== true) {
      throw new Error(response?.message || 'Save failed.')
    }
    // The save made a new revision; a later save from this editor sends it.
    if (response.revisionId !== undefined) revisionId.value = response.revisionId

    // Show what the page shows: a heading without its stored level.
    closeEditor('saved', isHeading.value ? plainTextValue.value : valueToSave)
  } catch (error) {
    // Drupal's words for a stale save; what was typed stays in the editor.
    saveError.value = editErrorMessage(error, 'Failed to save paragraph text.')
  } finally {
    isSaving.value = false
  }
}

async function saveFromKeyboard(): Promise<void> {
  await nextTick()
  await saveInline()
}

function cancelEditing(): void {
  closeEditor('cancel')
}

function scrollEditorIntoViewIfNeeded(): void {
  if (import.meta.client === false || editPanelRef.value === null) return

  const headerHeightRaw = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue('--ui-header-height')
    .trim()
  const headerHeight = Number.parseFloat(headerHeightRaw) || 0
  const rootFontSizeRaw = window.getComputedStyle(
    document.documentElement,
  ).fontSize
  const rootFontSize = Number.parseFloat(rootFontSizeRaw) || 16
  const extraTopOffset = 10 * rootFontSize
  const topSafeArea = headerHeight + extraTopOffset
  const panelRect = editPanelRef.value.getBoundingClientRect()
  const isOutsideViewport =
    panelRect.top < topSafeArea || panelRect.bottom > window.innerHeight - 12

  if (isOutsideViewport === false) return

  const panelTop =
    window.scrollY + editPanelRef.value.getBoundingClientRect().top
  const targetTop = Math.max(0, panelTop - topSafeArea)

  if (Math.abs(window.scrollY - targetTop) > 8) {
    y.value = targetTop
  }
}

onMounted(async () => {
  plainTextValue.value = isHeading.value ? headingTextForEditing(sourceTextRef.value) : sourceTextRef.value
  syncEditorBuffers(sourceTextRef.value)
  await nextTick()
  scrollEditorIntoViewIfNeeded()

  if (import.meta.client) {
    const handleKeydown = (event: KeyboardEvent) => {
      // The link panel answers Escape itself, closing only the panel.
      if ((event.target as HTMLElement | null)?.closest('[data-rich-text-link]')) return

      if (event.key === 'Escape') {
        // Cancel the edit only, not a drawer or dialog the text sits in.
        event.preventDefault()
        event.stopPropagation()
        cancelEditing()

        return
      }

      if (event.key === 'Enter' && event.metaKey) {
        event.preventDefault()
        void saveFromKeyboard()
      }
    }

    if (editPanelRef.value) {
      useEventListener(editPanelRef, 'keydown', handleKeydown, {
        capture: true,
      })
    } else {
      useEventListener(window, 'keydown', handleKeydown, { capture: true })
    }
  }
})
</script>

<template>
  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <div
      ref="editPanelRef"
      class="admin-ui admin-ui-scope admin-ui-panel rounded-lg"
    >
      <!-- One line of meaning, shown whole: the field wraps and grows instead
           of scrolling sideways, never narrower than a comfortable width, and
           Enter still saves. -->
      <div v-if="isLine" class="flex w-full flex-wrap items-start gap-2 p-2 sm:min-w-[min(28rem,calc(100vw-4rem))]">
        <UTextarea
          v-model="plainTextValue"
          :aria-label="fieldLabel"
          autofocus
          autoresize
          class="min-w-0 flex-1"
          :maxrows="6"
          :rows="1"
          @keydown.enter.prevent="saveFromKeyboard"
        />
        <UButton
          aria-label="Cancel"
          color="neutral"
          icon="i-lucide-x"
          size="sm"
          variant="soft"
          @click="cancelEditing"
        />
        <UButton
          aria-label="Save"
          color="neutral"
          icon="i-lucide-save"
          :loading="isSaving"
          size="sm"
          variant="solid"
          @click="saveInline"
        />
        <p v-if="saveError" class="admin-ui-status-error w-full text-sm" role="alert">{{ saveError }}</p>
      </div>

      <UTextarea
        v-else-if="isPlainText"
        v-model="plainTextValue"
        :aria-label="fieldLabel"
        :autoresize="true"
        class="w-full"
        :rows="8"
        :ui="{
          base: 'admin-editor-prose min-h-32 w-full resize-y rounded-lg p-4',
        }"
      />

      <!-- Opens with the cursor at the end, so typing goes in at once, as it
           does in the one-line field. -->
      <UEditor
        v-else
        v-slot="{ editor }"
        v-model="editorValue"
        autofocus="end"
        class="max-h-[60vh] min-h-32 w-full overflow-y-auto rounded-lg"
        content-type="html"
        :extensions="extensions"
        :handlers="customHandlers"
        :inject-css="false"
        placeholder="Type / for commands..."
        :starter-kit="paragraphTextStarterKit"
        :ui="editorUi"
      >
        <div :class="toolbarClass">
          <UEditorToolbar
            class="flex-wrap border-0 bg-transparent p-0"
            :editor="editor"
            :items="fixedToolbarItems"
          />
        </div>

        <UEditorToolbar
          :editor="editor"
          :items="bubbleToolbarItems"
          layout="bubble"
          :should-show="shouldShowBubbleToolbar"
        />

        <UEditorSuggestionMenu
          :editor="editor"
          :items="suggestionItems as never"
        />

        <UEditorDragHandle
          :editor="editor"
          :nested="editorNestedDragHandleOptions"
        />

        <EditRichTextLink
          v-if="linkRequest"
          :href="linkRequest.href"
          @apply="href => { editor.chain().focus().extendMarkRange('link').setLink(linkAttributes(href, linkRequest?.href)).run(); linkRequest = null }"
          @close="() => { editor.commands.focus(); linkRequest = null }"
          @remove="() => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); linkRequest = null }"
        />
      </UEditor>

      <div v-if="!isLine" class="mt-4 flex items-center justify-between gap-3 p-4">
        <span v-if="isSaving" class="admin-ui-status-saving text-sm"
          >Saving...</span
        >
        <span v-else-if="saveError" class="admin-ui-status-error text-sm">{{
          saveError
        }}</span>
        <span v-else class="text-sm text-transparent">Status</span>
        <div class="flex items-center gap-2">
          <UButton
            aria-label="Cancel"
            class="rounded-sm"
            color="neutral"
            icon="i-lucide-x"
            size="sm"
            :ui="{
              base: 'admin-ui-btn-base rounded-sm admin-ui-btn-neutral admin-ui-btn-soft',
            }"
            variant="soft"
            @click="cancelEditing"
          >
            Cancel
          </UButton>

          <UButton
            aria-label="Save"
            class="rounded-sm"
            color="neutral"
            icon="i-lucide-save"
            :loading="isSaving"
            size="sm"
            :ui="{
              base: 'admin-ui-btn-base rounded-sm admin-ui-btn-neutral admin-ui-btn-solid',
            }"
            variant="solid"
            @click="saveInline"
          >
            Save
          </UButton>
        </div>
      </div>
    </div>
  </UTheme>
</template>
