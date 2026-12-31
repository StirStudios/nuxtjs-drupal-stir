<script setup lang="ts">
import { useOptimizedDrupalHtml } from '#stir/composables/useOptimizedDrupalHtml'
import { editableTextScopeKey } from '#stir/utils/formattedTextEditTarget'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<{
  content?: string
  type?: string
  hide?: boolean
  isArticle?: boolean | string
  /** A placed block's edit form, sent only to people who may update it. */
  editLink?: string
  /** Set by the renderer when Drupal lets the current user edit this text. */
  editTarget?: unknown
}>()

// Saved text shows at once, also where nothing refetches the page (a drawer).
const saved = ref<string>()
const html = computed(() => saved.value ?? props.content)
const trustedHtml = useOptimizedDrupalHtml(html)
const inEditableText = inject(editableTextScopeKey, false)
const editable = computed(() => Boolean(props.editTarget) && !inEditableText)

watch(() => props.content, () => {
  saved.value = undefined
})

defineSlots<{
  default(): unknown
}>()
</script>

<template>
  <!-- A block Drupal sends as finished HTML still gets its edit tab. -->
  <EditLink v-if="editLink" :link="editLink" />
  <slot />
  <EditableRichText
    v-if="editable && html"
    :edit-target="editTarget"
    :text="html"
    @saved="value => saved = value"
  >
    <div v-drupal-markup="trustedHtml" />
  </EditableRichText>
  <div v-else-if="trustedHtml" v-drupal-markup="trustedHtml" />
</template>
