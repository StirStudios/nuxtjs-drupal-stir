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
// The text's height when editing starts, kept by the loading state so the
// page does not collapse and jump back while the editor loads.
const textBlock = useTemplateRef<{ $el?: Element }>('textBlock')
const reservedHeight = ref<number>()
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

  reservedHeight.value = textBlock.value?.$el?.getBoundingClientRect().height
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
  reservedHeight.value = undefined
}

// Closes the editor and returns focus to the tab that opened it, so
// keyboard work carries on there, whether the edit was saved or cancelled.
async function closeAndRefocus(refocus = shell.value?.refocusAfterSave) {
  stopEditing()
  await (refocus?.() ?? nextTick().then(() => shell.value?.focusControls?.()))
}

async function handleSaved(value: string) {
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
    await closeAndRefocus(refocus)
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
    :link="editLink"
    :parent-uuid="parentUuid"
    :quick-edit-label="label ? `Edit ${label}` : undefined"
    :show-quick-edit="
      canInlineEdit && isEditing === false && isLoadingEditor === false
    "
    @quick-edit="startEditing"
  >
    <template v-if="(isEditing || isLoadingEditor) && canInlineEdit">
      <LazyEditLoadingState v-if="isLoadingEditor" :height="reservedHeight" />
      <Suspense v-else>
        <LazyEditText
          :classes="classes"
          :edit-target="editTarget!"
          :label="label"
          :revision-id="editRevisionId"
          :source-text="editSourceText ?? sourceText"
          @cancel="closeAndRefocus()"
          @saved="handleSaved"
        />

        <template #fallback>
          <LazyEditLoadingState :height="reservedHeight" />
        </template>
      </Suspense>
    </template>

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
          <RichTextHtml
            ref="textBlock"
            :class="
              [classes, richTextClass]
                .filter(Boolean)
                .join(' ')
            "
            :html="trustedTextHtml"
          />
        </LazyRevealMotion>
        <RichTextHtml
          v-else
          ref="textBlock"
          :class="
            [classes, richTextClass]
              .filter(Boolean)
              .join(' ')
          "
          :html="trustedTextHtml"
        />
      </template>
    </template>
  </EditLink>
</template>
