<script setup lang="ts">
import { normalizeFormattedTextEditTarget } from '#stir/utils/formattedTextEditTarget'

/**
 * A short value (a price, a note) that editors can change in place. Pass the
 * `<field>Edit` target Stir Tools sends beside it; visitors get none, so they
 * see the value alone, or nothing when it is empty.
 */
const props = withDefaults(defineProps<{
  value?: string | number | null
  editTarget?: unknown
  /** Names the field in the prompt editors see when it is empty: "Add price". */
  label?: string
  as?: string
}>(), {
  value: null,
  editTarget: undefined,
  label: 'text',
  as: 'span',
})

const { canEditInline } = usePageContext()
const editor = useTemplateRef<{ startEditing: () => Promise<void> }>('editor')
const saved = ref<string>()
const shown = computed(() => saved.value ?? (props.value == null ? '' : String(props.value)))
// A short plain value edits on one line, saved with Enter. Headings keep
// their own mode so the stored level ("h4|") survives the save.
const target = computed(() => {
  const normalized = normalizeFormattedTextEditTarget(props.editTarget)

  return normalized && normalized.editorMode === 'plain'
    ? { ...normalized, editorMode: 'line' as const }
    : normalized
})
const editable = computed(() => target.value !== null && canEditInline())

watch(() => props.value, () => {
  saved.value = undefined
})
</script>

<template>
  <EditableRichText
    v-if="editable"
    ref="editor"
    :edit-target="target"
    :label="label"
    :text="shown"
    @saved="value => saved = value"
  >
    <component :is="as" v-if="shown">{{ shown }}</component>
    <button
      v-else
      class="admin-ui text-muted text-sm underline decoration-dotted underline-offset-4"
      type="button"
      @click="editor?.startEditing()"
    >
      Add {{ label }}
    </button>
  </EditableRichText>
  <component :is="as" v-else-if="shown">{{ shown }}</component>
</template>
