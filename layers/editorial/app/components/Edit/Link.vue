<script setup lang="ts">
import type { ComputedRef } from 'vue'
import type { EditAction, MediaEditTarget } from '#stir/types'
import {
  buildLayoutEditLinkIndex,
  buildPresentationEditTargetIndex,
  layoutEditLinksKey,
  presentationEditTargetsKey,
  withEditorDestination,
} from '#stir/utils/layoutEditLinks'
import { focusWhenReady } from '../../utils/editActionFocus'
import { createItemOrderAction, drupalViewItemOrderKey, editActionButtonClass } from '#stir/utils/drupalViewContext'
import { findElementMediaEdit, mediaEditBelongsTo, mediaFieldAction } from '#stir/utils/mediaEditTarget'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<{
  id?: number | string
  uuid?: string
  parentUuid?: string
  link?: string
  layoutLink?: string
  showQuickEdit?: boolean
  /** With isolated controls: a click on the content itself starts the quick edit. */
  clickToEdit?: boolean
  quickEditDisabled?: boolean
  quickEditLabel?: string
  /** Names this tab across page refreshes; by default its id and label do. */
  editKey?: string
  fullEditLabel?: string
  controlsPlacement?: 'sibling' | 'slot' | 'isolated'
  /**
   * Drupal's media edit target for this block's images. Left out, the tab
   * takes the one the renderer provides for this element; null opts out.
   */
  mediaEdit?: MediaEditTarget | null
}>()

const emit = defineEmits<{
  (e: 'quick-edit'): void
}>()

const slots = useSlots()
// Only a target for this tab's own element (its paragraph id or edit link).
const scopedMediaEdit = findElementMediaEdit(getCurrentInstance(), target => mediaEditBelongsTo(target, props.id, props.link))
// Text editors inside a block (isolated controls) keep to their text.
const mediaEdit = computed(() => props.mediaEdit !== undefined
  ? props.mediaEdit
  : props.controlsPlacement === 'isolated' ? null : scopedMediaEdit)
const { getPage } = useStirDrupalCe()
const page = getPage()
const route = useRoute()
const requestUrl = useRequestURL()
const providedLayoutEditLinks = inject(layoutEditLinksKey, null)
const providedPresentationEditTargets = inject(presentationEditTargetsKey, null)
const itemOrderParagraphId = inject(drupalViewItemOrderKey, null)
// The list's tab is hard to reach past its cards, so each card or item tab
// directly inside an orderable list offers Reorder too. The blocks inside a
// card do not: its tab already offers it.
const isListItem = computed(() => itemOrderParagraphId?.value != null
  && String(props.id) !== String(itemOrderParagraphId.value))

provide(drupalViewItemOrderKey, computed(() => isListItem.value ? null : itemOrderParagraphId?.value ?? null))
const fallbackLayoutEditLinks = providedLayoutEditLinks
  ? null
  : computed(() => buildLayoutEditLinkIndex(page.value))
const fallbackPresentationEditTargets = providedPresentationEditTargets
  ? null
  : computed(() => buildPresentationEditTargetIndex(page.value))

const hasQuickEdit = computed(() => props.showQuickEdit === true)
const frontendReturnUrl = computed(() =>
  new URL(route.fullPath, requestUrl.origin).toString(),
)
const fullEditLink = computed(() => {
  const link = typeof props.link === 'string' ? props.link.trim() : ''

  return link ? withEditorDestination(link, frontendReturnUrl.value) : ''
})
const hasLink = computed(() => fullEditLink.value.length > 0)

const layoutEditTarget = computed(() => {
  const explicitLink =
    typeof props.layoutLink === 'string' ? props.layoutLink.trim() : ''

  if (explicitLink) {
    return { editLink: explicitLink }
  }

  const parentUuid =
    typeof props.parentUuid === 'string' ? props.parentUuid.trim() : ''

  if (!parentUuid) return null

  return (
    providedLayoutEditLinks?.value.get(parentUuid)
    ?? fallbackLayoutEditLinks?.value.get(parentUuid)
    ?? null
  )
})
const layoutEditLink = computed(() => layoutEditTarget.value
  ? withEditorDestination(layoutEditTarget.value.editLink, frontendReturnUrl.value)
  : '',
)
const layoutPresentationParagraphId = computed(() => {
  const editLink = layoutEditTarget.value?.editLink ?? ''

  return editLink
    ? (
        providedPresentationEditTargets?.value.get(editLink)
        ?? fallbackPresentationEditTargets?.value.get(editLink)
      )?.paragraphId ?? null
    : null
})
const hasLayoutSettings = computed(
  () =>
    layoutEditLink.value.length > 0 &&
    layoutEditLink.value !== fullEditLink.value &&
    layoutPresentationParagraphId.value !== null,
)
const quickEditLabel = computed(() => props.quickEditLabel || 'Quick edit')
const fullEditLabel = computed(() => props.fullEditLabel || 'Full edit')
const layoutEditLabel = computed(() => 'Layout settings')
const presentationParagraphId = computed(() => {
  const link = typeof props.link === 'string' ? props.link.trim() : ''

  return link
    ? (
        providedPresentationEditTargets?.value.get(link)
        ?? fallbackPresentationEditTargets?.value.get(link)
      )?.paragraphId ?? null
    : null
})

// A tab never repeats what a tab around it already offers: a field inside a
// hero gets the hero's own edit link, so its pen and settings would open the
// same form. Each tab passes down what it and its ancestors offer.
type OfferedEditActions = { full: Set<string>, presentation: Set<number>, layout: Set<string> }
const offeredAbove = inject<ComputedRef<OfferedEditActions> | null>('stir-offered-edit-actions', null)
const offersFull = computed(() => hasLink.value && !offeredAbove?.value.full.has(fullEditLink.value))
const offersPresentation = computed(() => presentationParagraphId.value !== null
  && !offeredAbove?.value.presentation.has(presentationParagraphId.value))
const offersLayout = computed(() => hasLayoutSettings.value
  && !offeredAbove?.value.layout.has(layoutEditLink.value)
  && !offeredAbove?.value.full.has(layoutEditLink.value))

provide('stir-offered-edit-actions', computed<OfferedEditActions>(() => {
  const above = offeredAbove?.value
  const full = new Set(above?.full)
  const presentation = new Set(above?.presentation)
  const layout = new Set(above?.layout)

  if (offersFull.value) full.add(fullEditLink.value)
  if (offersPresentation.value) presentation.add(presentationParagraphId.value!)
  if (offersLayout.value) layout.add(layoutEditLink.value)

  return { full, presentation, layout }
}))

const singleActionLabel = computed(() => 'Edit')
const actionButtonClass = editActionButtonClass

const actions = computed<EditAction[]>(() => {
  const result: EditAction[] = []
  const hasSingleAction =
      Number(hasQuickEdit.value) +
      Number(offersFull.value) +
      Number(offersPresentation.value) +
      Number(offersLayout.value) ===
    1

  // Changing the images or video is the quickest edit, so its tab comes first.
  if (mediaEdit.value) {
    const { title, ariaLabel } = mediaFieldAction(mediaEdit.value)

    result.push({
      key: 'media',
      tooltip: title,
      ariaLabel,
      // One icon for every media tab; the label says what it changes.
      icon: 'i-lucide-image-play',
      variant: 'ghost',
      buttonClass: actionButtonClass,
      mediaEdit: mediaEdit.value,
    })
  }

  if (hasQuickEdit.value) {
    const tooltip = hasSingleAction
      ? singleActionLabel.value
      : quickEditLabel.value
    // A named field ("Edit price") says so; otherwise the section is meant.
    const ariaLabel = props.quickEditLabel || `${tooltip} this section`

    result.push({
      key: 'quick',
      tooltip,
      ariaLabel,
      icon: 'i-lucide-zap',
      variant: 'ghost',
      // Shown even where a click on the content opens the editor, so editors
      // can see the text is editable.
      buttonClass: actionButtonClass,
      disabled: props.quickEditDisabled === true,
    })
  }

  if (offersFull.value) {
    // A named target ("Edit menu") keeps its name, alone or not.
    const tooltip = props.fullEditLabel || (hasSingleAction ? singleActionLabel.value : fullEditLabel.value)
    const ariaLabel = props.fullEditLabel || `${tooltip} this section`

    result.push({
      key: 'full',
      tooltip,
      ariaLabel,
      icon: 'i-lucide-square-pen',
      variant: 'ghost',
      buttonClass: actionButtonClass,
      to: fullEditLink.value,
      navigateInPlace: true,
    })
  }

  if (offersPresentation.value) {
    const tooltip = hasSingleAction ? singleActionLabel.value : 'Quick settings'
    const ariaLabel = `${tooltip} for this section`

    result.push({
      key: 'presentation',
      tooltip,
      ariaLabel,
      icon: 'i-lucide-layout-template',
      variant: 'ghost',
      buttonClass: actionButtonClass,
      paragraphId: presentationParagraphId.value!,
      fullEditLink: fullEditLink.value,
    })
  }

  if (offersLayout.value) {
    const tooltip = hasSingleAction
      ? singleActionLabel.value
      : layoutEditLabel.value

    result.push({
      key: 'layout',
      tooltip,
      ariaLabel: `${tooltip} for this section`,
      icon: 'i-lucide-panels-top-left',
      variant: 'ghost',
      buttonClass: actionButtonClass,
      paragraphId: layoutPresentationParagraphId.value ?? undefined,
      fullEditLink: layoutEditLink.value,
    })
  }

  // The list's own tab, and each card or item tab directly inside it.
  const orderParagraphId = itemOrderParagraphId?.value ?? null

  if (orderParagraphId !== null && hasLink.value) {
    result.push(createItemOrderAction(orderParagraphId))
  }

  return result
})

const hasActions = computed(() => actions.value.length > 0)
const rendersSiblingControls = computed(
  () => props.controlsPlacement !== 'slot',
)
const isolatesControls = computed(
  () =>
    props.controlsPlacement === 'isolated' &&
    slots.default !== undefined,
)

const handleActionSelect = (key: EditAction['key']) => {
  if (key === 'quick') emit('quick-edit')
}

const shell = useTemplateRef<HTMLElement>('shell')

// A click on the text opens its editor. A click that follows a link, presses
// a control, ends a text selection or carries a modifier is left alone, so
// editors can still use the page; the tab stays for keyboard users.
function handleContentClick(event: MouseEvent) {
  if (!props.clickToEdit || event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if ((event.target as Element | null)?.closest('a, button, input, select, textarea, label, summary, [role="button"], [contenteditable="true"]')) return
  if (window.getSelection()?.toString()) return
  emit('quick-edit')
}

/** Focuses this block's edit tab, so keyboard work carries on there. */
function focusControls(): void {
  shell.value?.querySelector<HTMLElement>(':scope > [data-admin-ui-controls] button')?.focus({ preventScroll: true })
}

// Names this tab across a re-render: a save's refresh can replace the block,
// and focus then goes to the new block's tab, as dates and links do.
const tabKey = computed(() => props.editKey || (props.id ? `${props.id}:${props.quickEditLabel ?? ''}` : undefined))

/** Returns focus to this tab, or to its replacement once a refresh redraws it. */
function refocusAfterSave(): Promise<void> {
  const key = tabKey.value

  if (!key) {
    focusControls()

    return Promise.resolve()
  }

  return focusWhenReady(`[data-stir-edit="${CSS.escape(key)}"] > [data-admin-ui-controls] button`)
}

defineExpose({ focusControls, refocusAfterSave })
</script>

<template>
  <div
    v-if="isolatesControls"
    ref="shell"
    :class="['admin-ui-edit-shell', clickToEdit && 'admin-ui-click-edit']"
    :data-stir-edit="tabKey"
    @click="handleContentClick"
  >
    <slot
      :actions="actions"
      :has-actions="hasActions"
      :select-action="handleActionSelect"
    />
    <LazyEditControls
      v-if="hasActions"
      :actions="actions"
      @select="handleActionSelect"
    />
  </div>
  <template v-else>
    <slot
      :actions="actions"
      :has-actions="hasActions"
      :select-action="handleActionSelect"
    />
    <LazyEditControls
      v-if="hasActions && rendersSiblingControls"
      :actions="actions"
      @select="handleActionSelect"
    />
  </template>
</template>
