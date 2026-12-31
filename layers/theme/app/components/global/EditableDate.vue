<script setup lang="ts">
import { normalizeDateEditTarget } from '#stir/utils/dateEditTarget'

/**
 * Wraps a date line so editors can change its one-off dates in place. Pass the
 * `<field>Edit` target Stir Tools sends beside it; visitors get none, so they
 * see the slot alone. A repeating date links to the full form instead.
 */
const props = withDefaults(defineProps<{
  editTarget?: unknown
  /** Names the field for editors and screen readers: "Edit date". */
  label?: string
  /** The full edit form, offered for repeating dates. */
  editLink?: string
  /** Shows "Add {label}" to editors when there is no date yet. */
  empty?: boolean
}>(), {
  editTarget: undefined,
  label: 'date',
  editLink: undefined,
  empty: false,
})

const { canEditInline } = usePageContext()
const target = computed(() => normalizeDateEditTarget(props.editTarget))
const editable = computed(() => Boolean(target.value && !target.value.recurring && canEditInline()))
const fullFormLink = computed(() => target.value?.recurring && canEditInline() ? props.editLink : undefined)
// Names this date on the page, so the editor finds its tab after a save.
const fieldId = computed(() => target.value ? `${target.value.entityType}/${target.value.entityId}/${target.value.fieldName}` : undefined)
</script>

<template>
  <EditableField
    click-to-edit
    :editable="editable"
    :empty="empty"
    :field-id="fieldId"
    :full-form-link="fullFormLink"
    :label="label"
  >
    <template #editor="{ close }">
      <LazyEditDate
        v-if="target"
        :edit-target="target"
        :label="label"
        @cancel="close(false)"
        @saved="close(true)"
      />
    </template>
    <slot />
  </EditableField>
</template>
