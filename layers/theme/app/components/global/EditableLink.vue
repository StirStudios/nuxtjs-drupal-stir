<script setup lang="ts">
import { fieldEditId } from '#stir/utils/dateEditTarget'
import { normalizeLinkEditTarget } from '#stir/utils/linkEditTarget'

/**
 * Wraps a block's link so editors can change its text and address in place.
 * Pass the `<field>Edit` target Stir Tools sends beside it; visitors get
 * none, so they see the slot alone. A click on the link still follows it, so
 * the panel opens from its tab only.
 */
const props = withDefaults(defineProps<{
  editTarget?: unknown
  /** Names the field for editors and screen readers: "Edit link". */
  label?: string
  /** The block shows a file instead of its link: offer only the text. */
  textOnly?: boolean
}>(), {
  editTarget: undefined,
  label: 'link',
  textOnly: false,
})

const { canEditInline } = usePageContext()
const target = computed(() => normalizeLinkEditTarget(props.editTarget))
const editable = computed(() => Boolean(target.value && canEditInline()))
const fieldId = computed(() => target.value ? fieldEditId(target.value) : undefined)
</script>

<template>
  <EditableField :editable="editable" :field-id="fieldId" :label="label">
    <template #editor="{ close }">
      <LazyEditLinkField
        v-if="target"
        :edit-target="target"
        :label="label"
        :text-only="textOnly"
        @cancel="close(false)"
        @saved="close(true)"
      />
    </template>
    <slot />
  </EditableField>
</template>
