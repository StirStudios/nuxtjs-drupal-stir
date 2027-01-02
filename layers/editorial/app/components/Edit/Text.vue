<script setup lang="ts">
import { until, useEventListener, useWindowScroll } from '@vueuse/core'
import { linkAttributes, paragraphTextStarterKit, useParagraphTextEditor } from '../../composables/useParagraphTextEditor'
import { adminUiProps, adminUiTheme } from '../../utils/adminUiTheme'
import { editorNestedDragHandleOptions } from '../../utils/editorDragHandle'
import { normalizeEditorHtmlForSave } from '../../utils/normalizeEditorHtmlForSave'
import type { FormattedTextEditTarget } from '#stir/types'
import { headingTextForEditing, headingTextForSave } from '../../utils/headingText'
import { formattedTextApiPath } from '#stir/utils/formattedTextEditTarget'
import { editErrorMessage } from '../../utils/editErrorMessage'
import { holdEditClicks } from '../../utils/heldEditClick'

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
  /** `refocus` is false when the editor has already moved on elsewhere. */
  (e: 'cancel', refocus: boolean): void
  /** `afterRefresh` is for the page to call once it shows the new text. */
  (e: 'saved', value: string, refocus: boolean, afterRefresh?: () => void): void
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
const savedToast = useSavedToast()
const hintId = useId()
// Shown when leaving the field could not save it.
const leaveHint = ref(false)
const isPressed = ref(false)
let isUnmounted = false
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
  leaveHint.value = false
}

// Focus returns to the edit tab, except when the editor clicked elsewhere.
function shouldRefocus(): boolean {
  return !isLine.value || editPanelRef.value?.contains(document.activeElement) === true
}

// Closing the field moves the page, so a click in progress is handled first.
async function pressEnded(): Promise<void> {
  await until(isPressed).toBe(false)
  await new Promise(resolve => setTimeout(resolve))
}

function cancelEditing(): void {
  if (isLine.value && isSaving.value) return
  const refocus = shouldRefocus()

  isEditing.value = false
  emit('cancel', refocus)
}

function postText(text: string, revision: number | null | undefined) {
  return $fetch<{ ok: boolean; message?: string; revisionId?: number | null }>(
    formattedTextApiPath(props.editTarget),
    {
      method: 'POST',
      // A click away can also leave the page; the save still arrives.
      keepalive: isLine.value,
      body: { text, ...(revision !== undefined ? { revisionId: revision } : {}) },
    },
  ).then((response) => {
    if (response?.ok !== true) throw new Error(response?.message || 'Save failed.')

    return response
  })
}

// What the field held when it opened, and so what Undo puts back.
const openedWith = ref(plainTextValue.value)
const isUnchanged = computed(() => plainTextValue.value === openedWith.value)

async function saveInline() {
  if (isSaving.value) return

  const valueToSave = isPlainText.value
    ? isHeading.value ? headingTextForSave(sourceTextRef.value, plainTextValue.value) : plainTextValue.value
    : normalizeEditorHtmlForSave(editorValue.value)
  const previousValue = sourceTextRef.value
  // Without a revision the text was not read from Drupal, only from the page,
  // which leaves out a heading's level: nothing safe to put back.
  const canUndo = isLine.value && revisionId.value !== undefined
  const releaseClicks = isLine.value ? holdEditClicks() : undefined

  isSaving.value = true
  resetEditMessages()

  try {
    const response = await postText(valueToSave, revisionId.value)

    // The save made a new revision; a later save from this editor sends it.
    if (response.revisionId !== undefined) revisionId.value = response.revisionId

    const savedRevision = revisionId.value
    const showSaved = () => savedToast.saved(canUndo ? () => postText(previousValue, savedRevision) : undefined)

    if (isLine.value) await pressEnded()
    // The editor followed a link meanwhile: there is no field left to close.
    if (isUnmounted) {
      void releaseClicks?.(false)
      if (isLine.value) showSaved()

      return
    }

    const refocus = shouldRefocus()

    isEditing.value = false
    // Show what the page shows: a heading without its stored level.
    emit('saved', isHeading.value ? plainTextValue.value : valueToSave, refocus, isLine.value
      ? () => {
          showSaved()
          void releaseClicks?.()
        }
      : undefined)
  } catch (error) {
    // Drupal's words for a stale save; what was typed stays in the editor.
    saveError.value = editErrorMessage(error, 'Failed to save paragraph text.')
    void releaseClicks?.(false)
    if (isUnmounted) savedToast.failed('Not saved', `${saveError.value} You typed: “${plainTextValue.value}”`, 0)
  } finally {
    isSaving.value = false
  }
}

// Short fields have no Save button: clicking or tabbing away saves.
async function leaveField(event: FocusEvent): Promise<void> {
  if (!isEditing.value || isSaving.value) return

  const panel = editPanelRef.value

  if (event.relatedTarget instanceof Node && panel?.contains(event.relatedTarget)) return
  // Another window or browser tab took over; the field keeps its focus.
  if (panel?.contains(document.activeElement)) return

  if (isUnchanged.value) {
    await pressEnded()
    if (isEditing.value && !panel?.contains(document.activeElement)) cancelEditing()

    return
  }
  // A save redraws the page, which would empty another open editor.
  if ([...document.querySelectorAll('.admin-ui-panel')].some(other => other !== panel && !panel?.contains(other))) {
    leaveHint.value = true

    return
  }
  await saveInline()
}

async function saveFromKeyboard(): Promise<void> {
  await nextTick()
  if (isLine.value && isUnchanged.value) cancelEditing()
  else await saveInline()
}

onBeforeUnmount(() => {
  isUnmounted = true
  isEditing.value = false
  isPressed.value = false
})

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
  openedWith.value = plainTextValue.value
  syncEditorBuffers(sourceTextRef.value)
  // An earlier Undo would no longer match what is being edited.
  savedToast.clear()
  if (isLine.value) {
    useEventListener(document, 'pointerdown', () => { isPressed.value = true }, { capture: true })
    useEventListener(document, ['pointerup', 'pointercancel'], () => { isPressed.value = false }, { capture: true })
  }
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
           of scrolling sideways. It has no buttons, which a neighbouring card
           could cover. `cols` gives a comfortable width where there is room,
           and the field never reaches outside its column. -->
      <div v-if="isLine" class="w-full space-y-2 p-2" @focusout="leaveField">
        <UTextarea
          v-model="plainTextValue"
          :aria-describedby="hintId"
          :aria-label="fieldLabel"
          autofocus
          autoresize
          class="w-full"
          :cols="45"
          :loading="isSaving"
          :maxrows="6"
          :readonly="isSaving"
          :rows="1"
          @keydown.enter.prevent="saveFromKeyboard"
        />
        <p :id="hintId" :class="leaveHint ? 'text-sm' : 'sr-only'">Press Enter to save or Escape to cancel.</p>
        <div v-if="saveError" class="flex flex-wrap items-center gap-2">
          <p class="admin-ui-status-error min-w-0 flex-1 text-sm" role="alert">{{ saveError }}</p>
          <UButton color="neutral" size="xs" variant="soft" @click="cancelEditing" @mousedown.prevent>Discard</UButton>
        </div>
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
