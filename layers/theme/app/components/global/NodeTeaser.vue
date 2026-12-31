<script setup lang="ts">
import { useLocale } from '@nuxt/ui/composables/useLocale'
import { useTeaserPost } from '#stir/composables/useTeaserPost'
import { resolveDrupalTeaserLink } from '#stir/composables/useDrupalTeaserLink'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<{
  title?: string
  id?: string | number
  nid?: string | number
  url?: string
  editLink?: string
  created?: string
  orientation?: 'horizontal' | 'vertical'
  teaser: unknown
  titleOverlay?: boolean
  showDate?: boolean
  showDescription?: boolean
  path?: {
    alias?: string
  }
}>()

const href = computed(() =>
  resolveDrupalTeaserLink(props),
)

const { post, orientation } = useTeaserPost(props.teaser, {
  title: props.title,
  url: href.value,
  created: props.created,
  orientation: props.orientation,
  editLink: props.editLink,
})

const showDate = computed(() => props.showDate ?? true)
const showDescription = computed(() => props.showDescription ?? true)
const appConfig = useAppConfig()
const stirTheme = appConfig.stirTheme
const { locale } = useLocale()
const trustedDescription = computed(() =>
  trustedDrupalHtml(post.value.description),
)
const titleOverlay = computed(() => props.titleOverlay ?? false)
const teaserImage = computed(() => {
  const image = post.value.image

  if (!image) return null
  if (typeof image === 'string') {
    return {
      src: image,
      alt: post.value.title || props.title || '',
    }
  }

  const media = image as Record<string, unknown>
  const mediaAlt = typeof media.alt === 'string' ? media.alt : ''

  return {
    ...media,
    alt:
      (mediaAlt.length > 0
        ? mediaAlt
        : post.value.title || props.title || ''),
  }
})
const teaserImageProps = computed<Record<string, unknown>>(() => {
  const image = teaserImage.value

  return image && typeof image === 'object' ? image : {}
})

const layout = computed(() => {
  if (titleOverlay.value) return 'wide'

  return orientation.value === 'horizontal' ? 'row' : 'stacked'
})
// A title over the photo sits centred on an even tint, as the teaser always had.
const cardUi = computed(() => titleOverlay.value
  ? { root: 'rounded-none', body: 'inset-0 items-center justify-center bg-none bg-black/50 pt-4 text-center', eyebrow: 'sr-only' }
  : { root: stirTheme.media.rounded })
const date = computed(() => {
  const value = showDate.value ? post.value.date : ''
  const parsed = value ? new Date(value) : null

  if (!parsed || Number.isNaN(parsed.getTime())) return undefined

  return {
    iso: parsed.toISOString(),
    label: new Intl.DateTimeFormat(locale.value.code, { dateStyle: 'medium', timeZone: 'UTC' }).format(parsed),
  }
})
</script>

<template>
  <StirCard
    :edit-link="post.editLink"
    :heading-level="2"
    :layout="layout"
    :title="post.title || ''"
    :to="post.to"
    :ui="cardUi"
  >
    <template v-if="date" #eyebrow>
      <time :datetime="date.iso">{{ date.label }}</time>
    </template>
    <template v-if="teaserImage" #image>
      <MediaImage v-bind="teaserImageProps" :rounded-class="'rounded-none'" />
    </template>
    <template v-if="showDescription && trustedDescription && !titleOverlay" #description>
      <div class="mt-1 text-base text-pretty text-muted" v-html="trustedDescription" />
    </template>
  </StirCard>
</template>
