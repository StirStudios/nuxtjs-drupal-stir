<script setup lang="ts">
import { useItemOrder } from '#stir/composables/useItemOrder'
import { tv } from '@nuxt/ui/utils/tv'
import theme from '#build/ui/accordion'
import { AccordionContent, AccordionHeader, AccordionItem, AccordionRoot, AccordionTrigger } from 'reka-ui'
import type { Slots, VNode } from 'vue'
import { trustedDrupalHtml } from '#stir/utils/trustedDrupalHtml'
import { resolveHeadingTag } from '#stir/utils/headingTag'
import { resolveAlignClasses, resolveWidthClasses, type AlignConfig } from '#stir/utils/gridClasses'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<{
  id?: number | string
  uuid?: string
  parentUuid?: string
  region?: string

  text?: string
  textEdit?: unknown
  align?: AlignConfig
  classes?: string
  width?: string
  direction?: string

  editLink?: string
  itemOrder?: boolean
}>()

// Drupal's item_order: the tab offers "Reorder items" for the child items.
useItemOrder(() => props.itemOrder, () => props.id)

type AccordionItemProps = {
  id?: number | string
  uuid?: string
  parentUuid?: string
  header?: string
  headerTag?: string
  headerEdit?: unknown
  text?: string
  textEdit?: unknown
  editLink?: string
}

type AccordionEntry = {
  id?: number | string
  label: string
  value: string
  headerEdit?: unknown
  headingLevel: number | null
  buttonNodes: VNode[]
  contentHtml: string
  text?: string
  textEdit?: unknown
  editLink?: string
  parentUuid?: string
}

// The header wraps the trigger <button> as role="heading" + aria-level (the
// ARIA accordion pattern): a real h2-h6 can't sit inside the button, and the
// header is a div so the editable title can sit beside the button.
function headingLevelOf(tag: string): number | null {
  const match = /^h([2-6])$/.exec(tag)

  return match ? Number(match[1]) : null
}

const slots = useSlots()
const appConfig = useAppConfig()
const { canEditInline } = usePageContext()
// UAccordion's own theme and the site's ui.accordion overrides. The layer
// builds the accordion from the same Reka parts so an editor's title can sit
// outside the toggle button: a click on it edits rather than toggles.
const ui = computed(() => tv({
  extend: tv(theme),
  ...(appConfig.ui as { accordion?: Record<string, unknown> } | undefined)?.accordion,
  slots: {
    root: 'rounded-2xl border border-default bg-default',
    trigger: 'px-5 py-5 hover:bg-muted/40 data-[state=open]:bg-muted/40 md:px-6 md:py-6',
    label: 'text-highlighted text-lg font-semibold',
    trailingIcon: 'text-muted group-data-[state=open]:rotate-45',
    body: 'p-5 md:p-6',
  },
})())
const editsHeader = (item: AccordionEntry) => Boolean(item.headerEdit) && canEditInline()
const trustedTextHtml = computed(() => trustedDrupalHtml(props.text))
const sectionClasses = computed(() =>
  [
    'paragraph-accordion space-y-6',
    props.align ? 'w-full' : '',
    resolveAlignClasses(props.align),
    resolveWidthClasses(props.width, props.align),
    props.classes,
  ].filter(
    (value): value is string => typeof value === 'string' && value.length > 0,
  ),
)
const accordionNodes = computed<VNode[]>(() => {
  const nodes = slots.items?.() ?? slots.accordionItems?.() ?? []

  return Array.isArray(nodes) ? nodes : []
})
const items = computed<AccordionEntry[]>(() =>
  accordionNodes.value.map((node, index) => {
    const itemProps = (node.props ?? {}) as AccordionItemProps
    const itemSlots = node.children as Slots | null
    const label = itemProps.header?.trim() || `Item ${index + 1}`
    const value = String(itemProps.uuid ?? itemProps.id ?? index)

    return {
      id: itemProps.id,
      label,
      value,
      headerEdit: itemProps.headerEdit,
      headingLevel: headingLevelOf(resolveHeadingTag(itemProps.headerTag)),
      buttonNodes: itemSlots?.buttons?.() ?? [],
      contentHtml: trustedDrupalHtml(itemProps.text),
      text: itemProps.text,
      textEdit: itemProps.textEdit,
      editLink: itemProps.editLink,
      parentUuid: itemProps.parentUuid,
    }
  }),
)
</script>

<template>
  <ParagraphReveal
    :id="id"
    as="section"
    :class="sectionClasses"
    :direction="direction"
  >
    <EditLink :id="id" :link="editLink" :parent-uuid="parentUuid" />

    <div v-if="textEdit" class="prose text-muted max-w-none">
      <DrupalMarkup :content="text" :edit-target="textEdit" />
    </div>
    <div
      v-else-if="trustedTextHtml"
      class="prose text-muted max-w-none"
      v-html="trustedTextHtml"
    />

    <AccordionRoot
      v-if="items.length"
      :class="ui.root()"
      collapsible
      type="single"
      :unmount-on-hide="false"
    >
      <AccordionItem
        v-for="item in items"
        :key="item.value"
        v-slot="{ open }"
        :class="ui.item()"
        :value="item.value"
      >
        <AccordionHeader
          :aria-level="item.headingLevel ?? undefined"
          as="div"
          :class="ui.header()"
          :role="item.headingLevel ? 'heading' : undefined"
        >
          <!-- An editor's title edits on click; the button beside it,
               named by the title, still opens and closes the item. -->
          <div v-if="editsHeader(item)" :class="ui.trigger({ class: [ui.label(), 'flex-initial hover:bg-transparent'] })" :data-state="open ? 'open' : 'closed'">
            <EditableText :edit-target="item.headerEdit" label="title" :value="item.label" />
          </div>
          <AccordionTrigger :aria-label="editsHeader(item) ? item.label : undefined" :class="ui.trigger({ class: editsHeader(item) ? 'min-w-fit' : undefined })">
            <span v-if="!editsHeader(item)" :class="ui.label()">{{ item.label }}</span>
            <UIcon :class="ui.trailingIcon()" name="i-lucide-plus" />
          </AccordionTrigger>
        </AccordionHeader>

        <AccordionContent :class="ui.content()">
          <div :class="ui.body()">
            <div v-if="item.textEdit" class="prose text-muted max-w-none">
              <DrupalMarkup :content="item.text" :edit-target="item.textEdit" />
            </div>
            <div
              v-else-if="item.contentHtml"
              class="prose text-muted max-w-none"
              v-html="item.contentHtml"
            />

            <component
              :is="node"
              v-for="(node, index) in item.buttonNodes"
              :key="node.key ?? index"
            />

            <EditLink :id="item.id" :link="item.editLink" :parent-uuid="item.parentUuid" />
          </div>
        </AccordionContent>
      </AccordionItem>
    </AccordionRoot>
  </ParagraphReveal>
</template>
