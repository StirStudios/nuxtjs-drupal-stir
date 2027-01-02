<script setup lang="ts">
import { useRevealMotionConfig } from '#stir/composables/useRevealMotionConfig'
import { useRevealMotionScope } from '#stir/composables/useRevealMotionScope'
import { useOptimizedDrupalHtml } from '#stir/composables/useOptimizedDrupalHtml'
import { usePageRefresh } from '#stir/composables/usePageRefresh'
import type { EditableRichTextProps } from '#stir/types'
import {
  editableTextScopeKey,
  formattedTextApiPath,
  normalizeFormattedTextEditTarget,
} from '#stir/utils/formattedTextEditTarget'

const props = defineProps<EditableRichTextProps>()
const emit = defineEmits<{
  saved: [value: string]
}>()

provide(editableTextScopeKey, true)

const attrs = useAttrs()
const { canEditInline } = usePageContext()

const isEditing = ref(false)
const isLoadingEditor = ref(false)
const paragraphId = computed(() => Number(props.id || 0))
const editTarget = computed(() => {
  const configured = normalizeFormattedTextEditTarget(props.editTarget)

  if (configured) return configured
  if (paragraphId.value <= 0) return null

  return {
    entityType: 'paragraph',
    entityId: paragraphId.value,
    fieldName: 'field_text',
  }
})
const editSourceText = ref<string | null>(null)
// The revision the text was read from, sent back so Drupal refuses a stale save.
const editRevisionId = ref<number | null | undefined>(undefined)
const renderedText = ref(props.text ?? '')

const sourceText = computed(() => {
  const rawSnake = attrs.text_source ?? attrs['text-source']
  const snakeSource = typeof rawSnake === 'string' ? rawSnake : ''
  const normalizedTextSource = props.textSource?.trim()
    ? props.textSource
    : undefined

  return (
    normalizedTextSource ??
    (snakeSource.trim() ? snakeSource : undefined) ??
    props.text ??
    ''
  )
})

const trustedTextHtml = useOptimizedDrupalHtml(renderedText)
const canInlineEdit = computed(
  () => editTarget.value !== null && canEditInline(props.editLink),
)
const richTextClass = 'prose max-w-none'
// While the editor loads, and while a save refreshes the page, the text stays
// where it is, dimmed and marked busy, so the page never empties and jumps.
const busyClass = 'opacity-60 cursor-progress'
const textClass = computed(() =>
  [props.classes, richTextClass, isLoadingEditor.value && busyClass]
    .filter(Boolean)
    .join(' '),
)
const { getRevealDelayMs, useRevealMotionProps } =
  useRevealMotionConfig()
const { effect, staggerIndex } = useRevealMotionScope(() => props.direction)
const motionProps = useRevealMotionProps(
  effect,
  () => getRevealDelayMs(staggerIndex.value),
)
const hasRevealMotion = computed(() => 'whileInView' in motionProps.value)

async function startEditing() {
  if (isEditing.value || isLoadingEditor.value) return

  isLoadingEditor.value = true
  editSourceText.value = sourceText.value

  if (canInlineEdit.value && editTarget.value) {
    try {
      const response = await $fetch<{ ok: boolean; text?: string; revisionId?: number | null }>(
        formattedTextApiPath(editTarget.value),
      )

      if (response?.ok === true && typeof response.text === 'string') {
        editSourceText.value = response.text
        editRevisionId.value = response.revisionId
      }
    } catch {
      // Keep fallback source text if fetch fails.
    }
  }

  isEditing.value = true
  isLoadingEditor.value = false
}

const refreshPage = usePageRefresh()
const shell = useTemplateRef<{ focusControls?: () => void, refocusAfterSave?: () => Promise<void> }>('shell')

function stopEditing() {
  isEditing.value = false
  isLoadingEditor.value = false
  editSourceText.value = null
  editRevisionId.value = undefined
}

// Closes the editor and returns focus to the tab that opened it, so
// keyboard work carries on there, whether the edit was saved or cancelled.
async function closeAndRefocus(refocus = shell.value?.refocusAfterSave) {
  stopEditing()
  await (refocus?.() ?? nextTick().then(() => shell.value?.focusControls?.()))
}

async function handleSaved(value: string, shouldRefocus = true, afterRefresh?: () => void) {
  // Taken before the refresh, which may replace this block and its tab.
  const refocus = shell.value?.refocusAfterSave

  renderedText.value = value
  emit('saved', value)
  isLoadingEditor.value = true

  try {
    // The page route's refresh also follows a redirect: a new title can
    // give the page a new URL.
    await refreshPage()
  } finally {
    if (shouldRefocus) await closeAndRefocus(refocus)
    else stopEditing()
    afterRefresh?.()
  }
}

defineExpose({ startEditing })

watch(
  () => props.text,
  (value) => {
    renderedText.value = value ?? ''
  },
)
</script>

<template>
  <EditLink
    :id="id"
    ref="shell"
    :click-to-edit="canInlineEdit && !isEditing && !isLoadingEditor"
    controls-placement="isolated"
    :edit-key="editTarget ? `${editTarget.entityType}:${editTarget.entityId}:${editTarget.fieldName}` : undefined"
    :link="editLink"
    :parent-uuid="parentUuid"
    :quick-edit-label="label ? `Edit ${label}` : undefined"
    :show-quick-edit="
      canInlineEdit && isEditing === false && isLoadingEditor === false
    "
    @quick-edit="startEditing"
  >
    <!-- The editor takes the text's place only once its code has loaded;
         until then the fallback is the text itself. -->
    <Suspense v-if="isEditing && !isLoadingEditor && canInlineEdit">
      <LazyEditText
        :classes="classes"
        :edit-target="editTarget!"
        :label="label"
        :revision-id="editRevisionId"
        :source-text="editSourceText ?? sourceText"
        @cancel="(shouldRefocus?: boolean) => shouldRefocus === false ? stopEditing() : closeAndRefocus()"
        @saved="handleSaved"
      />

      <template #fallback>
        <RichTextHtml aria-busy="true" :class="[textClass, busyClass]" :html="trustedTextHtml" />
      </template>
    </Suspense>

    <template v-else-if="$slots.default || trustedTextHtml">
      <template v-if="$slots.default">
        <slot />
      </template>
      <template v-else>
        <LazyRevealMotion
          v-if="hasRevealMotion"
          :key="`text-${paragraphId}`"
          as-child
          v-bind="motionProps"
        >
          <RichTextHtml :aria-busy="isLoadingEditor || undefined" :class="textClass" :html="trustedTextHtml" />
        </LazyRevealMotion>
        <RichTextHtml v-else :aria-busy="isLoadingEditor || undefined" :class="textClass" :html="trustedTextHtml" />
      </template>
    </template>
    <span v-if="isLoadingEditor" class="sr-only" role="status">Loading editor</span>
  </EditLink>
</template>
