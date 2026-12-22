<script setup lang="ts">
type PrivacyNoticeLink = {
  label?: string
  title?: string
  text?: string
  url?: string
  href?: string
  to?: string
}

const appConfig = useAppConfig()
const route = useRoute()
const open = ref(false)
const isHydrated = ref(false)
const isDev = import.meta.dev
const config = computed(() => appConfig.privacyNotice)
const {
  accept: acceptConsent,
  decline: declineConsent,
  dismiss: dismissConsent,
  hasDecision,
  hasEmbeds,
} = usePrivacyConsent()
const isConsentMode = computed(() => config.value?.mode === 'consent')
const isEmbedsOnly = computed(() => config.value?.showOn === 'embeds')
const showsTitle = computed(() => isSetupNotice.value || config.value?.showTitle !== false)
const isDismissible = computed(() => config.value?.dismissible !== false)
const primaryButtonLabel = computed(() =>
  config.value?.buttonLabel || (isConsentMode.value ? 'Accept all' : 'Got it'),
)
const declineButtonLabel = computed(() =>
  config.value?.declineButtonLabel || (isConsentMode.value ? 'Reject all' : 'Decline'),
)
const noticeTermsUrl = computed(() =>
  config.value?.cookiePolicyUrl ? '' : config.value?.termsUrl,
)
const hasPolicyLinks = computed(() =>
  Boolean(noticeTermsUrl.value || config.value?.privacyUrl || config.value?.cookiePolicyUrl),
)

const isConfigured = computed(() => {
  if (!config.value?.enabled) return false

  return Boolean(config.value.title?.trim() && config.value.message?.trim())
})
const isSetupNotice = computed(() =>
  isDev && Boolean(config.value?.enabled) && !isConfigured.value,
)

let hasWarnedInvalidConfig = false

onMounted(() => {
  isHydrated.value = true
})

function closeNotice() {
  open.value = false
}

function accept() {
  // "Got it" on an embeds notice only acknowledges it, so a site that later
  // asks for consent does not count it as a yes.
  if (isEmbedsOnly.value && !isConsentMode.value) dismissConsent()
  else acceptConsent()
  closeNotice()
}

function decline() {
  declineConsent()
  closeNotice()
}

function dismiss() {
  dismissConsent()
  closeNotice()
}

function toRoutePath(url: string) {
  try {
    return new URL(url, 'https://example.com').pathname
  } catch {
    return url
  }
}

const ignorePaths = computed(() =>
  [
    config.value?.termsUrl,
    config.value?.privacyUrl,
    config.value?.cookieConsentUrl,
    config.value?.cookiePolicyUrl,
    ...(config.value?.links || []).map((link: PrivacyNoticeLink) =>
      link.url || link.href || link.to,
    ),
    ...(config.value?.legalLinks || []).map((link: PrivacyNoticeLink) =>
      link.url || link.href || link.to,
    ),
  ]
    .filter((url): url is string => typeof url === 'string' && url.length > 0)
    .map((url) => toRoutePath(url))
    .concat(config.value?.ignoredPaths || []),
)

const isMobileBar = computed(() => config.value?.mobilePresentation === 'bar')
const positionClass = computed(() => {
  const position = config.value?.position ?? 'center'

  if (isMobileBar.value) {
    if (position === 'left') return 'max-md:inset-x-0 md:left-4'
    if (position === 'right') return 'max-md:inset-x-0 md:right-4'
    return 'max-md:inset-x-0 md:left-1/2 md:-translate-x-1/2'
  }
  if (position === 'left') return 'left-3 sm:left-4'
  if (position === 'right') return 'right-3 sm:right-4'
  return 'left-1/2 -translate-x-1/2'
})
const wrapperClass = computed(() =>
  isMobileBar.value
    ? 'bottom-0 md:bottom-4 md:w-[26rem]'
    : 'bottom-3 w-[min(26rem,calc(100vw-1.5rem))] sm:bottom-4',
)

const noticeTitle = computed(() =>
  isSetupNotice.value ? 'Privacy notice config required' : config.value?.title,
)
const noticeMessage = computed(() =>
  isSetupNotice.value
    ? 'Set `privacyNotice.title` and `privacyNotice.message` in `app.config.ts` to enable this notice.'
    : config.value?.message,
)
const noticeCardRootClass = computed(() => [
  isSetupNotice.value ? 'shadow-xl ring-warning/40' : 'shadow-xl',
  isMobileBar.value && 'max-md:flex max-md:max-h-[20vh] max-md:flex-col max-md:rounded-none',
])
const noticeCardUi = computed(() => {
  const bar = isMobileBar.value

  return {
    root: noticeCardRootClass.value,
    body: [
      'space-y-3 text-sm leading-relaxed text-default',
      bar && 'max-md:min-h-0 max-md:overflow-y-auto max-md:space-y-1 max-md:px-3 max-md:py-1 max-md:text-xs max-md:leading-snug',
    ],
    footer: ['flex justify-end gap-2 pt-2', bar && 'max-md:px-3 max-md:py-2'],
    header: ['flex items-start justify-between gap-3', bar && 'max-md:px-3 max-md:py-2'],
  }
})

watch(
  [() => route.path, hasEmbeds],
  () => {
    if (!import.meta.client) return
    if (isEmbedsOnly.value && !hasEmbeds.value) {
      closeNotice()
      return
    }

    const isBot = navigator?.userAgent
      ? /bot|crawl|spider/i.test(navigator.userAgent)
      : false

    if (
      !hasDecision.value &&
      (isConfigured.value || isSetupNotice.value) &&
      !isBot &&
      !isPathIgnored(route.path, ignorePaths.value, config.value?.ignoredPathPrefixes)
    ) {
      open.value = true
    }
  },
  { immediate: true },
)

// A choice can also be made in another tab.
watch(hasDecision, (decided) => {
  if (decided) closeNotice()
})

watchEffect(() => {
  if (!isDev || hasWarnedInvalidConfig) return
  if (!config.value?.enabled || isConfigured.value) return

  hasWarnedInvalidConfig = true
  console.warn(
    '[PrivacyNotice] Enabled but missing required config: privacyNotice.title and privacyNotice.message.',
  )
})
</script>

<template>
  <div
    v-if="isHydrated && open && (isConfigured || isSetupNotice)"
    :aria-label="noticeTitle"
    aria-live="polite"
    :class="['fixed z-50', wrapperClass, positionClass]"
    role="dialog"
  >
    <UCard
      :ui="noticeCardUi"
      variant="outline"
    >
      <template v-if="showsTitle || isDismissible" #header>
        <p v-if="showsTitle" class="text-sm font-semibold text-default">
          {{ noticeTitle }}
        </p>
        <UButton
          v-if="isDismissible"
          aria-label="Dismiss cookie notice"
          class="ms-auto"
          color="neutral"
          icon="i-lucide-x"
          size="sm"
          square
          variant="ghost"
          @click="dismiss"
        />
      </template>

      <p class="text-default">{{ noticeMessage }}</p>

      <p v-if="isConfigured && hasPolicyLinks" class="text-default">
        {{ config.messageLinks }}
        <ULink
          v-if="noticeTermsUrl"
          class="text-primary underline"
          rel="noopener noreferrer"
          target="_blank"
          :to="noticeTermsUrl"
        >
          Terms of Service
        </ULink>
        <span v-if="noticeTermsUrl && (config.privacyUrl || config.cookiePolicyUrl)">
          and
        </span>
        <ULink
          v-if="config.privacyUrl"
          class="text-primary underline"
          rel="noopener noreferrer"
          target="_blank"
          :to="config.privacyUrl"
        >
          Privacy Policy
        </ULink>
        <span v-if="config.privacyUrl && config.cookiePolicyUrl"> and </span>
        <ULink
          v-if="config.cookiePolicyUrl"
          class="text-primary underline"
          rel="noopener noreferrer"
          target="_blank"
          :to="config.cookiePolicyUrl"
        >
          Cookie Policy
        </ULink>
      </p>

      <template v-if="isConfigured" #footer>
        <UButton
          v-if="isConsentMode"
          color="neutral"
          :label="declineButtonLabel"
          size="sm"
          variant="soft"
          @click="decline"
        />
        <UButton :label="primaryButtonLabel" size="sm" @click="accept" />
      </template>
    </UCard>
  </div>

</template>
