<script setup lang="ts">
import { normalizeDateEditTarget } from '#stir/utils/dateEditTarget'
import { pageRefreshKey, type PageRefresh } from '#stir/utils/pageRefresh'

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
const refreshPage = inject<PageRefresh | null>(pageRefreshKey, null)
const target = computed(() => normalizeDateEditTarget(props.editTarget))
const editable = computed(() => Boolean(target.value && !target.value.recurring && canEditInline()))
const fullFormLink = computed(() => target.value?.recurring && canEditInline() ? props.editLink : undefined)
const editing = ref(false)
const shell = useTemplateRef<{ focusControls?: () => void }>('shell')

async function close(saved: boolean): Promise<void> {
  editing.value = false
  // Drupal returns no formatted text, so the page shows the new dates once
  // its data is fetched again.
  if (saved) await (refreshPage ? refreshPage() : refreshNuxtData())
  await nextTick()
  shell.value?.focusControls?.()
}
</script>

<template>
  <EditLink
    v-if="editable || fullFormLink"
    ref="shell"
    controls-placement="isolated"
    :link="fullFormLink"
    :quick-edit-label="`Edit ${label}`"
    :show-quick-edit="editable && !editing"
    @quick-edit="editing = true"
  >
    <LazyEditDate
      v-if="editing && target"
      :edit-target="target"
      :label="label"
      @cancel="close(false)"
      @saved="close(true)"
    />
    <button
      v-else-if="empty && editable"
      class="admin-ui text-muted text-sm underline decoration-dotted underline-offset-4"
      type="button"
      @click="editing = true"
    >
      Add {{ label }}
    </button>
    <slot v-else />
  </EditLink>
  <slot v-else />
</template>
