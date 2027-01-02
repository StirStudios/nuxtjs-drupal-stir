<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { Comment, Fragment, type VNode } from 'vue'
import { tv } from '@nuxt/ui/utils/tv'
import type { MediaEditTarget } from '#stir/types'

/**
 * One card for listings: a photo (or placeholder), a title that links the
 * whole card, and ready-made lines. The site supplies the text and its theme;
 * the card works nothing out. Restyle it with `appConfig.ui.stirCard` or the
 * `ui` prop, which take the slots below.
 *
 * - square / wide: photo card, 1:1 or 16:9, details over the photo.
 * - stacked / row: photo above, or beside, the details (blog teasers).
 * - compact: a small block for a calendar cell; with a mouse, hovering shows
 *   the photo and details.
 */
const props = withDefaults(defineProps<{
  title: string
  headingLevel?: 2 | 3 | 4 | 5 | 6
  /** The whole card links here, through one real link labelled by the title. */
  to?: string
  /** Extra attributes for that link, such as a site's data-* hooks. */
  linkAttrs?: Record<string, string | number | undefined>
  layout?: 'square' | 'wide' | 'stacked' | 'row' | 'compact'
  /** The line above the title, such as the date. */
  eyebrow?: string
  /** Lines below the title, such as people and price; empty ones are dropped. */
  meta?: (string | undefined | null)[]
  /** An emphasised line, such as a change to the listing. */
  note?: string
  cta?: string
  cancelled?: boolean
  dimmed?: boolean
  highlighted?: boolean
  editLink?: string
  /**
   * The card's image field, when Drupal lets this user change it: the tab
   * then offers Change image. Left out, the tab looks one up as before.
   */
  mediaEdit?: MediaEditTarget | null
  ui?: Partial<Record<keyof typeof theme.slots, string>>
}>(), {
  headingLevel: 3,
  to: undefined,
  linkAttrs: undefined,
  layout: 'square',
  eyebrow: undefined,
  meta: undefined,
  note: undefined,
  cta: undefined,
  editLink: undefined,
  mediaEdit: undefined,
  ui: undefined,
})

// Drupal row props a card does not declare would otherwise land in the
// markup as attributes.
defineOptions({ inheritAttrs: false })

const emit = defineEmits<{
  /** A plain left click on the card's link; prevent it to handle it yourself. */
  click: [event: MouseEvent]
}>()

const slots = defineSlots<{
  image?(): VNode[]
  placeholder?(): VNode[]
  /** Over the photo, top left (rooms, roles). */
  badges?(): VNode[]
  /** Over the photo, top right (the type). "Cancelled" comes first. */
  'badges-end'?(): VNode[]
  /** The compact block's lines above its title (time, tag). */
  'compact-top'?(): VNode[]
  /** The compact block's lines below its title; defaults to the meta. */
  compact?(): VNode[]
  /** The line above the title; defaults to `eyebrow`, e.g. a <time>. */
  eyebrow?(): VNode[]
  /** Rich text after the lines, such as a summary. */
  description?(): VNode[]
  /** Replaces the eyebrow, title, meta, note and CTA block. */
  details?(): VNode[]
}>()

const theme = {
  slots: {
    root: 'group relative isolate overflow-hidden rounded-lg bg-elevated transition-[opacity,filter] duration-500',
    // Photos taller than their box crop from near the top, to keep heads in.
    media: 'absolute inset-0 [&_.media]:size-full [&_img]:size-full [&_img]:object-cover [&_img]:object-[50%_10%] [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105',
    link: 'absolute inset-0 z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    top: 'absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2 pointer-events-none',
    badges: 'flex flex-wrap gap-1',
    badgesEnd: 'flex flex-wrap justify-end gap-1',
    body: 'absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-linear-to-t from-black/90 via-black/50 to-transparent p-4 pt-24 text-white',
    eyebrow: 'text-sm text-white/90',
    title: 'text-lg leading-tight font-bold text-white',
    meta: 'text-sm text-white/80',
    note: 'text-sm font-semibold text-error',
    cta: 'mt-1 text-base font-semibold text-primary',
    compact: 'relative rounded-md bg-default px-2 py-1.5 text-xs transition-colors hover:bg-elevated',
    compactTitle: 'text-xs leading-snug font-semibold text-highlighted',
    popover: 'w-64',
    popoverMedia: 'relative aspect-square overflow-hidden bg-elevated [&_.media]:size-full [&_img]:size-full [&_img]:object-cover [&_img]:object-[50%_10%]',
    popoverBody: 'flex flex-col gap-0.5 p-3 text-sm',
  },
  variants: {
    layout: {
      square: { root: 'aspect-square' },
      wide: { root: 'aspect-video' },
      // The details sit below or beside the photo, in the page's colours.
      stacked: {
        root: 'flex flex-col bg-default ring ring-default',
        media: 'relative inset-auto aspect-video overflow-hidden',
        body: 'relative inset-auto flex-1 bg-none p-4 sm:p-6 text-default',
        eyebrow: 'mb-2 text-muted', title: 'text-xl text-pretty font-semibold text-highlighted', meta: 'text-muted',
      },
      row: {
        root: 'grid bg-default ring ring-default sm:grid-cols-2',
        media: 'relative inset-auto aspect-video overflow-hidden sm:aspect-auto sm:min-h-full',
        body: 'relative inset-auto bg-none p-4 sm:p-6 text-default justify-center',
        eyebrow: 'mb-2 text-muted', title: 'text-xl text-pretty font-semibold text-highlighted', meta: 'text-muted',
      },
      compact: {},
    },
    cancelled: { true: { root: 'opacity-70', compact: 'opacity-70', title: 'line-through', compactTitle: 'line-through' } },
    dimmed: { true: { root: 'opacity-40 grayscale' } },
    highlighted: { true: { root: 'z-10 ring-2 ring-primary' } },
  },
}

// In the template each article holds its own edit tab as its last child, so
// the tab anchors to this card, not to whatever holds it.
// Listings often bind whole data rows, so only a site's styling hooks reach
// the article: class, style, id and data-* attributes.
const attrs = useAttrs()
const hooks = computed(() => Object.fromEntries(Object.entries(attrs)
  .filter(([key]) => key === 'class' || key === 'style' || key === 'id' || key.startsWith('data-'))))

const appConfig = useAppConfig()
const override = (appConfig.ui as Record<string, unknown> | undefined)?.stirCard as Partial<typeof theme> | undefined
const ui = computed(() => tv({ extend: tv(theme), ...override })({
  layout: props.layout,
  cancelled: props.cancelled,
  dimmed: props.dimmed,
  highlighted: props.highlighted,
}))
const cls = (slot: keyof typeof theme.slots) => ui.value[slot]({ class: props.ui?.[slot] })

// A slot counts as filled only if it renders more than empty v-if comments.
function filled(nodes: VNode[] | undefined): boolean {
  return (nodes ?? []).some(node => node.type !== Comment && (node.type !== Fragment || filled(node.children as VNode[])))
}

const hasImage = () => filled(slots.image?.())
const lines = computed(() => (props.meta ?? []).map(line => line?.trim()).filter((line): line is string => Boolean(line)))
const state = computed(() => [props.cancelled && 'cancelled', props.dimmed && 'dimmed', props.highlighted && 'highlighted'].filter(Boolean).join(' ') || undefined)
const heading = computed(() => `h${props.headingLevel}`)
const canHover = useMediaQuery('(hover: hover) and (pointer: fine)')

function onClick(event: MouseEvent): void {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  emit('click', event)
}
</script>

<template>
  <UPopover
    v-if="layout === 'compact'"
    :content="{ side: 'right', align: 'start', sideOffset: 8 }"
    mode="hover"
    :open="canHover ? undefined : false"
    :open-delay="300"
  >
    <article v-bind="hooks" :class="cls('compact')" data-slot="compact" :data-state="state">
      <slot name="compact-top" />
      <component :is="heading" :class="cls('compactTitle')" data-slot="compactTitle">
        <a
          v-if="to"
          class="after:absolute after:inset-0"
          v-bind="linkAttrs"
          :href="to"
          @click="onClick"
        >{{ title }}</a>
        <template v-else>{{ title }}</template>
      </component>
      <!-- A given compact slot replaces the lines even if it renders nothing. -->
      <slot v-if="slots.compact" name="compact" />
      <p v-for="line in lines" v-else :key="line" class="text-muted">{{ line }}</p>
      <p v-if="cancelled" class="mt-1 font-semibold text-error uppercase">Cancelled</p>
      <EditLink :link="editLink" :media-edit="mediaEdit" />
    </article>

    <template #content>
      <div :class="cls('popover')">
        <div :class="cls('popoverMedia')">
          <slot v-if="hasImage()" name="image" />
          <slot v-else name="placeholder" />
        </div>
        <div :class="cls('popoverBody')">
          <p class="font-semibold text-highlighted" :class="{ 'line-through': cancelled }">{{ title }}</p>
          <p v-if="eyebrow" class="text-muted">{{ eyebrow }}</p>
          <p v-for="line in lines" :key="line" class="text-muted">{{ line }}</p>
          <p v-if="note" class="font-semibold text-error">{{ note }}</p>
        </div>
      </div>
    </template>
  </UPopover>

  <article v-else v-bind="hooks" :class="cls('root')" :data-layout="layout" data-slot="root" :data-state="state">
    <div :class="cls('media')" data-slot="media">
      <slot v-if="hasImage()" name="image" />
      <slot v-else name="placeholder" />
    </div>

    <a
      v-if="to"
      :aria-label="title"
      :class="cls('link')"
      v-bind="linkAttrs"
      :href="to"
      @click="onClick"
    />

    <div :class="cls('top')">
      <div :class="cls('badges')"><slot name="badges" /></div>
      <div :class="cls('badgesEnd')">
        <UBadge v-if="cancelled" color="error" label="Cancelled" />
        <slot name="badges-end" />
      </div>
    </div>

    <div :class="cls('body')" data-slot="body">
      <slot name="details">
        <p v-if="eyebrow || slots.eyebrow" :class="cls('eyebrow')" data-slot="eyebrow"><slot name="eyebrow">{{ eyebrow }}</slot></p>
        <component :is="heading" :class="cls('title')" data-slot="title">{{ title }}</component>
        <p v-for="line in lines" :key="line" :class="cls('meta')">{{ line }}</p>
        <p v-if="note" :class="cls('note')">{{ note }}</p>
        <slot name="description" />
        <p v-if="cta" :class="cls('cta')">{{ cta }}</p>
      </slot>
    </div>
    <EditLink :link="editLink" :media-edit="mediaEdit" />
  </article>
</template>
