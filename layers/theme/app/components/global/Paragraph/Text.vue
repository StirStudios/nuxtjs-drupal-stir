<script setup lang="ts">
import type { EditableRichTextProps } from '#stir/types'
import { resolveBooleanProp } from '#stir/utils/nuxtUiProps'
import { toEditableRichTextProps } from '#stir/utils/editableRichText'
import { resolveAlignClasses, resolveWidthClasses, type AlignConfig } from '#stir/utils/gridClasses'
import { resolvePresentationCard, resolvePresentationClasses } from '#stir/utils/presentationClasses'
import { resolveSpacingClasses } from '#stir/utils/spacingClasses'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<
  EditableRichTextProps & {
    eyebrow?: string
    align?: AlignConfig
    card?: boolean
    cardVariant?: string
    width?: string
    spacingTop?: string
    spacingBottom?: string
    region?: string
    surface?: string
    presentationVariant?: string
    textEdit?: unknown
  }
>()

const presentation = useAppConfig().stirTheme?.presentation
const spacing = computed(() => resolveSpacingClasses(presentation?.spacing, props.spacingTop, props.spacingBottom))
// The Surface styles the whole paragraph box (card or wrapper, with its
// eyebrow); the Variant styles the prose content.
const surfaceClasses = computed(() => resolvePresentationClasses(presentation, { surface: props.surface }))
const richTextProps = computed(() => toEditableRichTextProps(props, resolvePresentationClasses(
  presentation,
  { variant: props.presentationVariant },
)))
const alignClasses = computed(() => resolveAlignClasses(props.align))
const wrapStyles = computed(() =>
  [resolveWidthClasses(props.width, props.align), spacing.value].filter(
    (value): value is string => typeof value === 'string' && value.length > 0,
  ),
)
// A card surface, or the legacy Card and Card style fields.
const surfaceCard = computed(() => resolvePresentationCard(presentation, props.surface))
const isCard = computed(() => Boolean(surfaceCard.value) || resolveBooleanProp(props.card))

const cardVariant = computed(() => {
  const variants = ['outline', 'solid', 'soft', 'subtle'] as const
  const requested = typeof surfaceCard.value === 'string' ? surfaceCard.value : props.cardVariant

  return variants.find((variant) => variant === requested) ?? 'outline'
})
</script>

<template>
  <WrapDiv :align="alignClasses" :styles="wrapStyles">
    <!-- Fill the cell only when the card is alone in it; beside siblings in a region, a full-height card pushes them out of the section. -->
    <UCard v-if="isCard" :class="['only:h-full', surfaceClasses]" :variant="cardVariant">
      <ContentEyebrow :text="eyebrow" />
      <EditableRichText v-bind="richTextProps" />
    </UCard>
    <div v-else-if="eyebrow?.trim() || surfaceClasses" :class="['paragraph-text', surfaceClasses]">
      <ContentEyebrow :text="eyebrow" />
      <EditableRichText v-bind="richTextProps" />
    </div>
    <EditableRichText v-else v-bind="richTextProps" />
  </WrapDiv>
</template>
