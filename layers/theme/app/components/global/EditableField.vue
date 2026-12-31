<script setup lang="ts">
/**
 * The shared frame for a field editors change in place through a panel (a
 * date, a link): its edit tab, the panel while editing, an "Add" prompt when
 * empty, and the field's own markup otherwise. Visitors get the markup alone.
 */
const props = withDefaults(defineProps<{
  /** Names this field on the page, so its tab is found again after a save. */
  fieldId?: string
  /** Names the field for editors and screen readers: "Edit date". */
  label: string
  editable?: boolean
  /** The full edit form, offered when the field cannot be edited here. */
  fullFormLink?: string
  /** Shows "Add {label}" to editors when the field is empty. */
  empty?: boolean
  /** A click on the field opens the panel; off where the field is a link. */
  clickToEdit?: boolean
}>(), {
  fieldId: undefined,
  editable: false,
  fullFormLink: undefined,
  empty: false,
  clickToEdit: false,
})

const editing = ref(false)
const shell = useTemplateRef<{ focusControls?: () => void }>('shell')

// After a save the panel refreshes the page and focuses the new tab itself;
// after Cancel this block is still here, so its tab takes focus.
async function close(saved: boolean): Promise<void> {
  editing.value = false
  if (saved) return
  await nextTick()
  shell.value?.focusControls?.()
}

const open = () => { editing.value = true }
</script>

<template>
  <!-- `contents` keeps the marker out of the layout; EditLink passes no
       attributes on. Rendered for editors only. -->
  <div v-if="props.editable || props.fullFormLink" class="contents" :data-field-edit="fieldId">
    <EditLink
      ref="shell"
      :click-to-edit="clickToEdit && editable && !editing"
      controls-placement="isolated"
      :link="fullFormLink"
      :quick-edit-label="`Edit ${label}`"
      :show-quick-edit="editable && !editing"
      @quick-edit="open"
    >
      <slot v-if="editing" :close="close" name="editor" />
      <button
        v-else-if="empty && editable"
        class="admin-ui text-muted text-sm underline decoration-dotted underline-offset-4"
        type="button"
        @click="open"
      >
        Add {{ label }}
      </button>
      <slot v-else />
    </EditLink>
  </div>
  <slot v-else />
</template>
