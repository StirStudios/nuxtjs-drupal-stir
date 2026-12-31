<script setup lang="ts">
import { useItemOrder } from '#stir/composables/useItemOrder'
import { useSlotsToolkit } from '#stir/composables/useSlotsToolkit'
import { trustedDrupalHtml } from '#stir/utils/trustedDrupalHtml'
import { resolveUiColor } from '#stir/utils/nuxtUiProps'
import { resolveHeadingTag } from '#stir/utils/headingTag'
import { resolveAlignClasses, resolveWidthClasses, type AlignConfig } from '#stir/utils/gridClasses'

type UITimelineItem = {
  date?: string
  title?: string
  headingTag: string
  icon?: string
  description?: string
  slot?: string
}

type TimelineNodeProps = {
  date?: unknown
  header?: unknown
  headerTag?: unknown
  icon?: unknown
  text?: unknown
}

const props = defineProps<{
  id?: number | string
  uuid?: string
  parentUuid?: string
  region?: string

  align?: AlignConfig
  direction?: string
  classes?: string
  width?: string
  color?: string

  editLink?: string
  itemOrder?: boolean
}>()

// Drupal's item_order: the tab offers "Reorder items" for the child items.
useItemOrder(() => props.itemOrder, () => props.id)

const vueSlots = useSlots()
const tk = useSlotsToolkit(vueSlots)
const timelineNodes = computed(() => tk.slot('timeline'))

function stringProp(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

const timelineItems = computed<UITimelineItem[]>(() =>
  timelineNodes.value.map((vnode) => {
    const p = tk.propsOf<TimelineNodeProps>(vnode)

    return {
      date: stringProp(p.date, 'Present'),
      title: stringProp(p.header).trim(),
      headingTag: resolveHeadingTag(stringProp(p.headerTag)),
      icon: stringProp(p.icon, 'i-lucide-rocket'),
      description: trustedDrupalHtml(stringProp(p.text)),
      slot: 'rich',
    }
  }),
)

const alignClasses = computed(() => resolveAlignClasses(props.align))
const wrapperClasses = computed(() =>
  ['w-full', props.classes, resolveWidthClasses(props.width, props.align)].filter(Boolean).join(' '),
)
const timelineColor = computed(() => resolveUiColor(props.color))
</script>

<template>
  <ParagraphReveal :id="id" :direction="direction">
    <WrapDiv :align="alignClasses" :styles="wrapperClasses">
      <EditLink :id="id" :link="editLink" :parent-uuid="parentUuid">
        <UTimeline
          class="max-w-3xl"
          :color="timelineColor"
          :default-value="timelineItems.length - 1"
          :items="timelineItems"
          :ui="{
            // Nuxt UI's default text-dimmed date is 3.67:1 at 12px on the dark
            // surface. text-muted clears 4.5:1 at the same size, as the sibling
            // description already does.
            date: 'text-muted',
          }"
        >
          <template #rich-title="{ item }: { item: UITimelineItem }">
            <component
              :is="item.headingTag"
              v-if="item.title"
              class="font-medium text-highlighted text-sm"
            >
              {{ item.title }}
            </component>
          </template>

          <template #rich-description="{ item }: { item: UITimelineItem }">
            <div class="prose max-w-none" v-html="item.description" />
          </template>
        </UTimeline>
      </EditLink>
    </WrapDiv>
  </ParagraphReveal>
</template>
