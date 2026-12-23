<script setup lang="ts">
import { createReusableTemplate } from '@vueuse/core'
import { resolveDrupalCeConfig } from '../../../../foundation/shared/utils/drupalCeConfig'
import {
  resolveUiButtonVariant,
  resolveUiColor,
} from '../../utils/nuxtUiProps'
import {
  authLayoutContextKey,
  defaultAuthImagePosition,
  defaultAuthLayout,
  resolveAuthImagePosition,
  resolveAuthLayout,
  type AuthImagePosition,
  type AuthLayout,
} from '../../utils/authLayout'
import type {
  AuthChrome,
  AuthPageConfig,
} from '../../types/theme'
import {
  resolveAuthCardConfig,
  resolveAuthChrome,
  resolveAuthPageKey,
} from '../../utils/authTheme'

const route = useRoute()
const [DefineAuthContent, ReuseAuthContent] = createReusableTemplate()
const runtimeConfig = useRuntimeConfig()
const $img = useImage()
const resolveImage = $img as unknown as (
  source: string,
  modifiers?: {
    width?: number | string
    height?: number | string
    quality?: number | string
    format?: string
  },
) => string

const resolveConfigString = (value: unknown, fallback = ''): string => {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

const authPageKey = computed(() => resolveAuthPageKey(route))
const themeAuth = useAuthTheme()
const themePageConfig = computed<AuthPageConfig>(() =>
  authPageKey.value ? themeAuth.value.pages?.[authPageKey.value] || {} : {},
)

// middleware/authChrome.global.ts renders the layout; with chrome it owns
// <main> and the header's space.
const chrome = computed<AuthChrome>(() =>
  resolveAuthChrome(themeAuth.value, authPageKey.value),
)
const hasChrome = computed(() => chrome.value !== 'none')
// The theme's default layout provides its header mode; the auth layer does
// not depend on the theme, so a page without that layout assumes fixed.
const headerMode = inject<Ref<'fixed' | 'sticky'>>('stirHeaderMode', ref('fixed'))
const pageMinHeightClass = computed(() => {
  if (!hasChrome.value) return 'min-h-screen'

  // A fixed header sits over the page, so the page still fills the viewport;
  // a sticky header takes its own space.
  return headerMode.value === 'sticky'
    ? 'min-h-[calc(100dvh-var(--ui-header-height))]'
    : 'min-h-dvh'
})

const pageBackgroundClass = computed(() =>
  resolveConfigString(
    themePageConfig.value.backgroundClass,
    resolveConfigString(
      themeAuth.value.backgroundClass,
      'bg-muted/50 dark:bg-default',
    ),
  ),
)

const showBackgroundDecoration = computed(() => {
  if (typeof themePageConfig.value.showBackgroundDecoration === 'boolean') {
    return themePageConfig.value.showBackgroundDecoration
  }

  if (typeof themeAuth.value.showBackgroundDecoration === 'boolean') {
    return themeAuth.value.showBackgroundDecoration
  }

  return true
})

const imagePosition = computed<AuthImagePosition>(() =>
  resolveAuthImagePosition(themePageConfig.value.imagePosition) ||
  resolveAuthImagePosition(themeAuth.value.imagePosition) ||
  defaultAuthImagePosition,
)

const showIcon = computed(() => {
  if (typeof themePageConfig.value.showIcon === 'boolean') {
    return themePageConfig.value.showIcon
  }

  if (typeof themeAuth.value.showIcon === 'boolean') {
    return themeAuth.value.showIcon
  }

  return true
})

const backButtonConfig = computed(() => ({
  ...themeAuth.value.backButton,
  ...themePageConfig.value.backButton,
}))
const cardConfig = computed(() =>
  resolveAuthCardConfig(themeAuth.value, authPageKey.value),
)

const pageBackgroundImage = computed(() => {
  const themePageImage = themePageConfig.value.backgroundImage?.trim() || ''

  if (themePageImage) {
    return themePageImage
  }

  const themeImage = themeAuth.value.backgroundImage?.trim() || ''

  if (themeImage) {
    return themeImage
  }

  return ''
})

const pageLayout = computed<AuthLayout>(() =>
  resolveAuthLayout(themePageConfig.value.layout) ||
  resolveAuthLayout(themeAuth.value.layout) ||
  defaultAuthLayout({
    pageKey: authPageKey.value,
    hasBackgroundImage: Boolean(pageBackgroundImage.value),
    hasChrome: hasChrome.value,
  }),
)

const resolvedBackgroundImage = computed(() => {
  const image = pageBackgroundImage.value

  if (!image) {
    return ''
  }

  if (!image.startsWith('/')) {
    return image
  }

  const apiBase = resolveDrupalCeConfig(runtimeConfig.public).drupalBaseUrl

  return apiBase ? `${apiBase}${image}` : image
})

const deliveredBackgroundImage = computed(() => {
  const image = resolvedBackgroundImage.value

  if (!image) {
    return ''
  }

  return resolveImage(image, {
    width: 1920,
    quality: 80,
    format: 'webp',
  })
})

const pageStyle = computed(() =>
  pageLayout.value === 'card' && deliveredBackgroundImage.value
    ? ({ backgroundImage: `url('${deliveredBackgroundImage.value}')` } as const)
    : undefined,
)

const imagePanelStyle = computed(() =>
  deliveredBackgroundImage.value
    ? ({ backgroundImage: `url('${deliveredBackgroundImage.value}')` } as const)
    : undefined,
)

const isSplitImageFirst = computed(() => imagePosition.value === 'left')
const hasResolvedBackgroundImage = computed(() => Boolean(resolvedBackgroundImage.value))
const isResolvedPageSplit = computed(() =>
  pageLayout.value === 'page-split' && hasResolvedBackgroundImage.value,
)
const isResolvedCardSplit = computed(() =>
  pageLayout.value === 'card-split' && hasResolvedBackgroundImage.value,
)

const isStudio = computed(() => pageLayout.value === 'studio')

const pageContainerClass = computed(() =>
  isStudio.value
    ? 'grid bg-default text-left lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'
    : isResolvedPageSplit.value
    ? 'grid bg-cover bg-center bg-no-repeat text-left lg:grid-cols-2 lg:bg-none'
    : [
        'relative flex flex-col items-center justify-center overflow-hidden bg-cover bg-center bg-no-repeat px-4 py-10 text-center',
        pageBackgroundClass.value,
        { 'bg-muted': isResolvedCardSplit.value },
      ],
)

// A stable hook for site CSS, e.g. a header styled over the photo.
const hasFullBleedBackground = computed(() => Boolean(pageStyle.value))

const pageContainerStyle = computed(() =>
  isResolvedPageSplit.value ? imagePanelStyle.value : pageStyle.value,
)

const mainClass = computed(() =>
  isStudio.value
    ? 'flex w-full items-center justify-center px-6 py-12 sm:px-10'
    : isResolvedPageSplit.value
    ? 'flex min-h-screen w-full items-center justify-center px-4 py-10 sm:px-6 lg:bg-default lg:px-12'
    : [
        'relative z-10',
        isResolvedCardSplit.value ? 'w-full max-w-5xl' : 'w-full max-w-md',
      ],
)

const backButtonProps = computed(() => ({
  show: backButtonConfig.value.enabled === true,
  label: resolveConfigString(backButtonConfig.value.label, 'Back'),
  to: resolveConfigString(backButtonConfig.value.to, '/'),
  class: resolveConfigString(backButtonConfig.value.class, 'fixed bottom-4 left-4 z-50 shadow-md'),
  icon: resolveConfigString(backButtonConfig.value.icon, 'i-lucide-arrow-left'),
  color: resolveUiColor(backButtonConfig.value.color, 'neutral'),
  variant: resolveUiButtonVariant(backButtonConfig.value.variant, 'ghost'),
}))

const layoutContext = computed(() => ({
  layout: pageLayout.value,
  imagePosition: imagePosition.value,
  image: deliveredBackgroundImage.value,
  showIcon: showIcon.value,
  card: cardConfig.value,
}))

provide(authLayoutContextKey, layoutContext)
</script>

<template>
  <DefineAuthContent>
    <div :class="{ 'w-full max-w-md': isResolvedPageSplit, 'w-full max-w-sm': isStudio }">
      <div
        v-if="$slots['secondary-action']"
        class="mb-4 text-left"
      >
        <slot name="secondary-action" />
      </div>
      <slot />
    </div>
  </DefineAuthContent>

  <div
    class="w-full"
    :class="[pageMinHeightClass, pageContainerClass, { 'auth-background': hasFullBleedBackground }]"
    role="presentation"
    :style="pageContainerStyle"
  >
    <div
      v-if="isResolvedPageSplit && isSplitImageFirst"
      aria-hidden="true"
      class="hidden min-h-screen bg-cover bg-center bg-no-repeat lg:block"
      :style="imagePanelStyle"
    />
    <div
      v-if="!isStudio && !isResolvedPageSplit && showBackgroundDecoration && !hasResolvedBackgroundImage"
      aria-hidden="true"
      class="pointer-events-none absolute -top-32 -left-24 size-80 rounded-full bg-primary/15 blur-3xl sm:size-96"
    />
    <div
      v-if="!isStudio && !isResolvedPageSplit && showBackgroundDecoration && !hasResolvedBackgroundImage"
      aria-hidden="true"
      class="pointer-events-none absolute -right-24 -bottom-32 size-80 rounded-full bg-primary/10 blur-3xl sm:size-96"
    />
    <!-- The site layout owns <main> when chrome is on. -->
    <main
      v-if="!hasChrome"
      id="main-content"
      :class="mainClass"
      role="main"
      tabindex="-1"
    >
      <ReuseAuthContent />
    </main>
    <div v-else :class="mainClass">
      <ReuseAuthContent />
    </div>
    <div
      v-if="isResolvedPageSplit && !isSplitImageFirst"
      aria-hidden="true"
      class="hidden min-h-screen bg-cover bg-center bg-no-repeat lg:block"
      :style="imagePanelStyle"
    />
    <AuthStudioPanel v-if="isStudio" />
  </div>

  <UButton
    v-if="backButtonProps.show"
    :class="backButtonProps.class"
    :color="backButtonProps.color"
    :icon="backButtonProps.icon"
    :label="backButtonProps.label"
    :to="backButtonProps.to"
    :variant="backButtonProps.variant"
  />
</template>
