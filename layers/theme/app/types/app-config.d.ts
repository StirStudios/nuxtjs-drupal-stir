import type { UiFieldVariantName } from '../../../foundation/app/types/ui'
import type { CmsGlobalSeoConfig } from './CmsGlobalSeo'
import type { RouteHeroDefinition, RouteHeroVariant } from './RouteHero'

export type { UiFieldVariantName } from '../../../foundation/app/types/ui'

// Nuxt app config is intentionally extensible so downstream layers can add
// project-specific keys without augmenting every branch up front.
type LooseRecord = Record<string, unknown>
type ClassValue = string
// Values bound straight to Vue's `:class` or a Nuxt UI `ui` slot, which also accept a list.
type ClassListValue = ClassValue | ClassValue[]
type UiColorName = 'error' | 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'neutral'
type UiButtonVariantName = 'solid' | 'outline' | 'soft' | 'subtle' | 'ghost' | 'link' | 'material'
type UiNavigationVariantName = 'link' | 'pill'
type UiSizeName = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'

type PrivacyNoticeLink = {
  label?: string
  title?: string
  text?: string
  url?: string
  href?: string
  to?: string
} & LooseRecord

type PrivacyNoticeConfig = {
  enabled?: boolean
  mode?: 'consent' | 'notice'
  /**
   * `site` (default): every page. `embeds`: only pages where an embedded
   * tool calls `registerEmbed()`, for `notice` mode.
   */
  showOn?: 'site' | 'embeds'
  /** False drops the title and puts text and buttons in one row; it still names the notice for screen readers. */
  showTitle?: boolean
  position?: 'left' | 'center' | 'right'
  dismissible?: boolean
  title?: string
  message?: string
  messageLinks?: string
  buttonLabel?: string
  declineButtonLabel?: string
  termsUrl?: string
  privacyUrl?: string
  cookieConsentUrl?: string
  cookiePolicyUrl?: string
  links?: PrivacyNoticeLink[]
  legalLinks?: PrivacyNoticeLink[]
  /** Pages that never show the notice; skipping records no decision. */
  ignoredPaths?: string[]
  /** Path prefixes that never show the notice (`/checkout` also covers `/checkout/...`). */
  ignoredPathPrefixes?: string[]
  /** Below `md`: floating `card` (default) or a compact full-width `bar`. */
  mobilePresentation?: 'card' | 'bar'
} & LooseRecord

type PopupConfig = {
  enabled?: boolean
  component?: string
  /** Popup title when the paragraph's webform has none; blank falls back to 'Announcement'. */
  title?: string
  dismissalTtlDays?: number
  hideWhenLoggedIn?: boolean
  /** Below `md`, render the popup as a bottom sheet. Default 'modal'. */
  mobilePresentation?: 'modal' | 'drawer'
  /** Phone trigger fallback when the paragraph sets none; unset uses the popup trigger. */
  mobileTrigger?: 'delay' | 'scroll'
} & LooseRecord

export type StirThemeButtonLikeConfig = {
  class?: ClassValue
  color?: UiColorName
  icon?: string
  size?: UiSizeName
  variant?: UiButtonVariantName
} & LooseRecord

type ProtectedRoutesConfig = {
  requireLoginPaths?: string[]
  loginPath?: string
  allowAuthenticatedUserBypass?: boolean
  fallbackRedirectPath?: string
} & LooseRecord

type PlausibleConfig = {
  enabled?: boolean
  domain?: string
} & LooseRecord

type AnalyticsConfig = {
  plausible?: PlausibleConfig
} & LooseRecord

type ThirdPartyScriptsConfig = {
  allowedOrigins?: {
    enzuzo?: string[]
  }
} & LooseRecord

type ColorModeConfig = {
  forced?: boolean
  preference?: 'light' | 'dark' | 'system'
  showToggle?: boolean
  lightRoutes?: string[]
  darkRoutes?: string[]
} & LooseRecord

type StirThemeOverlayConfig = {
  portal?: boolean | string | HTMLElement
} & LooseRecord

type StirThemeNavigationActionItem = {
  match: string | number
  as?: 'button' | 'navigation'
  mobile?: 'menu' | 'button' | 'hidden'
  color?: UiColorName
  variant?: UiButtonVariantName
  size?: UiSizeName
  class?: ClassValue
  icon?: string
}

type StirThemeNavigationConfig = {
  mode?: 'fixed' | 'sticky'
  modeRoutes?: Partial<Record<'fixed' | 'sticky', string[]>>
  logo?: boolean
  brand?: boolean
  logoClass?: ClassValue
  logoScrolledClass?: ClassValue
  /** CSS length for the unscrolled header, emitted in the server HTML as `--ui-header-height` so hydration measures without a layout shift. */
  height?: string
  hidden?: boolean
  transparentAtTop?: boolean
  /** Surface of the transparent header over a dark hero (an image, or text on a dark no-media fallback): 'dark' puts the header in dark mode so it reads on it. Elsewhere it keeps the page's colour mode. */
  transparentSurface?: 'auto' | 'light' | 'dark'
  base?: ClassValue
  background?: ClassValue
  container?: ClassValue
  color?: UiColorName
  variant?: UiNavigationVariantName
  /** Nuxt UI NavigationMenu slot classes for the header menu only, such as `{ link: 'uppercase' }`; `ui.navigationMenu` styles every menu, the editorial one too. */
  ui?: Partial<Record<string, ClassValue>>
  contentOrientation?: 'horizontal' | 'vertical'
  desktopLayout?: 'default' | 'split-logo' | 'centered-toggle' | 'toggle' | string
  /** Width from which the desktop menu replaces the menu toggle: lg (1024px, default) or xl (1280px), for a longer menu. */
  desktopBreakpoint?: 'lg' | 'xl' | string
  logoMenuMarker?: string
  toggleDirection?: 'left' | 'right' | string
  toggleIcon?: ClassValue
  toggleTransparentClass?: ClassValue
  toggleClass?: ClassValue
  /** Nuxt UI variant and colour of the menu toggle and the slideover close button. */
  toggleVariant?: UiButtonVariantName
  toggleColor?: UiColorName
  toggleComponent?: string
  actionsComponent?: string
  actionItems?: StirThemeNavigationActionItem[]
  header?: ClassValue
  splitLogo?: {
    center?: ClassValue
    container?: ClassValue
    desktopNav?: ClassValue
    leftNav?: ClassValue
    logoLink?: ClassValue
    mobileLogo?: ClassValue
    mobileLeft?: ClassValue
    right?: ClassValue
    rightNav?: ClassValue
  } & LooseRecord
  highlight?: {
    show?: boolean
    color?: UiColorName
  } & LooseRecord
  slideover?: {
    logo?: boolean
    angle?: boolean
    angleDeg?: number
    angleOffsetX?: number | string
    link?: ClassValue
    list?: ClassValue
    body?: ClassValue
    content?: ClassValue
    portal?: boolean
    overlay?: boolean
    unmountOnHide?: boolean
  } & LooseRecord
} & LooseRecord

type StirThemeHeroNodeTypeConfig = {
  layout?: 'background' | 'inline'
  media?: 'first' | 'last'
}

type StirThemeHeroSpacing = {
  mediaSpacing?: ClassValue
  noMediaSpacing?: ClassValue
  textSpacing?: ClassValue
  hide?: ClassValue
}

type StirThemeHeroConfig = {
  actions?: ClassValue
  base?: ClassValue
  mediaAppearance?: ClassValue
  mediaSpacing?: ClassValue
  noMediaSpacing?: ClassValue
  noMediaFallback?: ClassValue
  textSpacing?: ClassValue
  backdrop?: ClassValue
  inline?: {
    base?: ClassValue
    text?: ClassValue
  } & LooseRecord
  nodeTypes?: Record<string, StirThemeHeroNodeTypeConfig>
  /** Spacing under a sticky header, which takes its own space; the plain keys clear a fixed header that sits over the page. */
  sticky?: StirThemeHeroSpacing
  front?: {
    subtitle?: 'replace' | 'below'
    subtitleClass?: ClassValue
    /** Classes for the site's AppLogo above the hero text; empty shows no logo. */
    logo?: string
    showText?: boolean
  } & LooseRecord
  overlay?: ClassValue
  isFront?: ClassValue
  image?: {
    base?: ClassValue
    isFront?: ClassValue
    section?: ClassValue
  } & LooseRecord
  text?: {
    heading?: ClassValue
    base?: ClassValue
    isFront?: ClassValue
  } & LooseRecord
  hide?: ClassValue
} & LooseRecord

type StirThemeRouteHeroVariantConfig = {
  base?: ClassListValue
  band?: ClassListValue
  container?: ClassListValue
  content?: ClassListValue
} & LooseRecord

type StirThemeRouteHeroConfig = {
  enabled?: boolean
  elements?: string[]
  imageSelection?: 'first' | 'random'
  parallax?: boolean
  routes?: RouteHeroDefinition[]
  base?: ClassListValue
  band?: ClassListValue
  surface?: ClassListValue
  visual?: ClassListValue
  image?: ClassValue
  overlay?: ClassListValue
  container?: ClassListValue
  content?: ClassListValue
  eyebrow?: ClassListValue
  title?: ClassListValue
  description?: ClassListValue
  actions?: ClassListValue
  // A site may add its own variants; Section.vue looks the hero's variant up by key.
  variants?: Partial<Record<RouteHeroVariant | (string & {}), StirThemeRouteHeroVariantConfig>>
} & LooseRecord

type StirThemeClearLayoutConfig = {
  title?: ClassListValue
} & LooseRecord

type StirThemeLinkHubConfig = {
  root?: ClassValue
  backgroundImage?: ClassValue
  backgroundOverlay?: ClassValue
  main?: ClassValue
  container?: ClassValue
  logoLink?: ClassValue
  logo?: ClassValue
  heading?: ClassValue
  content?: ClassValue
  contact?: ClassValue
  socials?: ClassValue
  email?: ClassValue
} & LooseRecord

type StirThemeSocialConfig = {
  title?: string
  tooltip?: string
  url?: string
  icon?: string
  iconSize?: ClassValue
} & LooseRecord

type StirThemeFooterConfig = {
  base?: ClassValue
  container?: ClassValue
  content?: ClassValue
  centerSlot?: ClassValue
  layout?: 'default' | 'columns' | 'stacked' | string
  logo?: ClassValue
  menu?: ClassValue
  menuItem?: ClassValue
  menuList?: ClassValue
  requireSiteName?: boolean
  rights?: string
  left?: ClassValue
  leftSlot?: ClassValue
  right?: ClassValue
  rightSlot?: ClassValue
  sections?: {
    left?: string[]
    center?: string[]
    right?: string[]
  } & LooseRecord
  showCopyright?: boolean
  showEmail?: boolean
  showFooterRegion?: boolean
  showLogo?: boolean
  showMenu?: boolean
  showPoweredBy?: boolean
  showSlogan?: boolean
  showSocials?: boolean
  showSubFooterRegion?: boolean
  copyright?: ClassValue
  email?: ClassValue
  /** Links inside footer sentences (email, copyright, credit); keep an underline for WCAG 1.4.1. */
  footerInlineLinks?: ClassValue
  /** Footer menu links (NavigationMenu `link` slot); empty by default so Nuxt UI styles them. */
  footerLinks?: ClassValue
  poweredBy?: ClassValue
  slogan?: ClassValue
  socialIcon?: ClassValue
  socials?: ClassValue
} & LooseRecord

type StirThemeMediaConfig = {
  base?: ClassValue
  /** Reveal for galleries (several images or videos) when neither the paragraph nor the page sets an Animation; false for none. */
  galleryReveal?: string | false
  heights?: Record<string, ClassValue>
  rounded?: ClassValue
  image?: {
    format?: 'avif' | 'gif' | 'jpeg' | 'jpg' | 'png' | 'webp'
    quality?: number
    // The theme container in px (max width, horizontal padding per breakpoint).
    container?: {
      maxWidth: number
      padding: Partial<Record<'default' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl', number>>
    }
    coverHeights?: Record<string, { min: number, vw: number, max: number, maxSvh?: number }>
  } & LooseRecord
  video?: {
    loadMinWidth?: number
    loadStrategy?: 'after-load' | 'immediate'
    wrapper?: ClassValue
  }
  transitions?: Record<string, ClassValue>
  effects?: Record<string, ClassValue>
} & LooseRecord

type StirThemeCarouselConfig = {
  marqueeRepeat?: Partial<Record<'horizontal' | 'vertical', number>>
  padding?: ClassValue
  root?: ClassListValue
  arrows?: {
    prev?: StirThemeButtonLikeConfig
    next?: StirThemeButtonLikeConfig
    prevIcon?: string
    nextIcon?: string
  } & LooseRecord
} & LooseRecord

type StirThemeModalConfig = {
  title?: boolean
  description?: {
    media?: boolean
  } & LooseRecord
} & LooseRecord

type StirThemeWebformConfig = {
  showToasts?: boolean
  scrollToTopOnSuccess?: boolean
  scrollToTopOnReset?: boolean
  scrollToTopDelayMs?: number
  scrollToTopFallbackDelayMs?: number
  spacing?: ClassValue
  formClass?: ClassValue
  labels?: {
    floating?: boolean
    base?: string | string[]
  } & LooseRecord
  fieldGroupHeader?: ClassValue
  /** Shown above a wizard page that asks one radio question, which moves on as soon as it is answered by click or tap. Empty turns that off: changing step on an answer needs advance notice (WCAG 3.2.2). */
  autoAdvanceNotice?: string
  /** Classes for a wizard page's heading; falls back to `fieldGroupHeader`. `sr-only` keeps it for screen readers (focus moves to it on each step) where the stepper already shows it. */
  wizardPageTitle?: ClassValue
  /** Radios whose options have descriptions, shown as cards. `indicator: 'hidden'` drops the dot; `ui` adds classes to RadioGroup slots. */
  cardRadio?: {
    indicator?: 'start' | 'end' | 'hidden'
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
    ui?: Partial<Record<'fieldset' | 'item' | 'base' | 'label' | 'description' | 'wrapper', string>>
  }
  fieldGroup?: ClassValue
  fieldInput?: ClassValue
  fieldText?: ClassValue
  response?: ClassValue
  description?: ClassValue
  help?: ClassValue
  submitAlign?: ClassValue
  submitComponent?: string
  buttonClass?: ClassValue
  submitButtonSize?: UiSizeName
  fieldVariant?: UiFieldVariantName
} & LooseRecord

export type StirThemeFormsConfig = {
  floatingLabels?: boolean
  variant?: UiFieldVariantName
} & LooseRecord

type StirThemeTurnstileConfig = {
  appearance?: 'always' | 'execute' | 'interaction-only'
} & LooseRecord

type StirThemeCardConfig = {
  base?: ClassValue
  effect?: ClassValue
  sizes?: Record<string, ClassValue>
  defaultGradient?: string
} & LooseRecord

/**
 * Nuxt UI page-card effects for every Feature card: `spotlight` lights the
 * border under the pointer, `highlight` draws a coloured border. Off by default.
 */
type StirThemeFeatureConfig = {
  spotlight?: boolean
  spotlightColor?: UiColorName
  highlight?: boolean
  highlightColor?: UiColorName
}

type StirThemeScrollButtonConfig = {
  enabled?: boolean
  base?: ClassValue
  icon?: string
  variant?: UiButtonVariantName
  showAtScrollY?: number
} & LooseRecord

type StirThemeErrorCopy = {
  title?: string
  message?: string
}

/** Error page wording and clear button; see useStirErrorPage(). */
type StirThemeErrorConfig = {
  /** 404. */
  notFound?: StirThemeErrorCopy
  /**
   * 503: Drupal's Maintenance mode is on. Drupal is the switch, and its
   * maintenance message is shown when it sends one; `message` is the fallback.
   */
  maintenance?: StirThemeErrorCopy & {
    /** Seconds sent as Retry-After, so browsers and crawlers come back. */
    retryAfter?: number
  }
  /** 502 and 504: the backend failing. */
  backend?: StirThemeErrorCopy
  /** Anything else; without it the error keeps its own status message. */
  generic?: StirThemeErrorCopy
  label?: string
  color?: UiColorName
  size?: UiSizeName
  icon?: string
  variant?: Exclude<UiButtonVariantName, 'material'>
} & LooseRecord

export type StirThemeAuthConfig = {
  backgroundClass?: ClassValue
  backgroundImage?: string
  layout?: 'card' | 'page-split' | 'card-split' | 'studio'
  imagePosition?: 'left' | 'right'
  showBackgroundDecoration?: boolean
  showIcon?: boolean
  backButton?: StirThemeAuthBackButtonConfig
  card?: StirThemeAuthCardConfig
  secondaryAction?: StirThemeAuthSecondaryActionConfig
  submitButton?: StirThemeButtonLikeConfig
  pages?: Partial<Record<StirThemeAuthPageKey, StirThemeAuthPageConfig>>
} & LooseRecord

type StirThemeAuthPageKey =
  | 'login'
  | 'logout'
  | 'protectedPage'
  | 'register'
  | 'passwordRequest'
  | 'passwordReset'
  | 'verify'

export type StirThemeAuthPageConfig = {
  backgroundClass?: ClassValue
  backgroundImage?: string
  layout?: 'card' | 'page-split' | 'card-split' | 'studio'
  imagePosition?: 'left' | 'right'
  showBackgroundDecoration?: boolean
  showIcon?: boolean
  backButton?: StirThemeAuthBackButtonConfig
  card?: StirThemeAuthCardConfig
  secondaryAction?: StirThemeAuthSecondaryActionConfig
} & LooseRecord

export type StirThemeAuthBackButtonConfig = StirThemeButtonLikeConfig & {
  enabled?: boolean
  label?: string
  to?: string
}

export type StirThemeAuthSecondaryActionConfig = StirThemeAuthBackButtonConfig & {
  wrapperClass?: ClassValue
}

export type StirThemeAuthCardConfig = {
  class?: ClassValue
  ui?: Record<string, string>
  variant?: 'solid' | 'outline' | 'soft' | 'subtle'
}

type StirThemeRevealConfig = {
  durationMs?: number
  distancePx?: number
  threshold?: number
  rootMargin?: string
  staggerMs?: number
  ease?: [number, number, number, number]
} & LooseRecord

type StirThemeAnimationsConfig = {
  once?: boolean
  reveal?: StirThemeRevealConfig
} & LooseRecord

type StirThemePageTransitionType = 'none' | 'crossfade' | 'cover'

type StirThemePageCoverConfig = {
  /** CSS colour of the panel. Default `var(--ui-primary)`. */
  color?: string
  /** Global component drawn inside the panel, such as a branded surface. */
  surface?: {
    component: string
    props?: LooseRecord
    class?: ClassValue
  }
  /** Shape that grows from the pointer, or from the top-right corner. Default circle. */
  shape?: 'circle' | 'square' | 'triangle'
  /** Icon name shown in the centre of the cover, for example a logo icon. */
  icon?: string
  iconClass?: ClassValue
  /** Default 620. */
  coverDurationMs?: number
  /** Fade-out once the new page has rendered. Default 720. */
  revealDurationMs?: number
  /** Cubic-bezier control points. Default [0.76, 0, 0.24, 1]. */
  ease?: [number, number, number, number]
}

type StirThemePageTransitionConfig = {
  /**
   * Default 'crossfade'. 'crossfade' uses browser View Transitions and is read
   * at build time; 'cover' draws a panel over the page while it changes; 'none' turns transitions off.
   */
  type?: StirThemePageTransitionType
  /** Crossfade duration. Default 150. */
  durationMs?: number
  cover?: StirThemePageCoverConfig
}

type StirThemeArticleConfig = {
  container?: ClassValue
} & LooseRecord

type StirThemeSectionsConfig = {
  /** Custom element names; a page section containing any of them hydrates at once instead of near the screen. */
  hydrateImmediately?: string[]
}

type StirThemeNodeConfig = {
  /** Classes wrapping a page node's content, for example its vertical spacing. */
  pageContentClass?: ClassValue
} & LooseRecord

type StirThemePresentationOption = {
  label: string
  class: string
  /**
   * 'dark' renders the choice in dark mode: the layer adds the `dark` class,
   * so Nuxt UI's colour tokens and dark: utilities switch, and native controls
   * follow. Default: the page's colour mode.
   */
  colorMode?: 'dark'
  /**
   * Surfaces only: render the paragraph as a card. A Layout uses the theme
   * card; a Text paragraph uses a Nuxt UI card of this variant (outline when
   * true). Replaces the Card and Card style fields.
   */
  card?: true | 'outline' | 'solid' | 'soft' | 'subtle'
}

type StirThemePresentationConfig = {
  surfaces?: Record<string, StirThemePresentationOption>
  variants?: Record<string, StirThemePresentationOption>
  richText?: string[]
  /** Classes for the Space above/below steps, over the layer's sizes. */
  spacing?: Partial<Record<'xsmall' | 'small' | 'medium' | 'large', { top: string, bottom: string }>>
}

type StirThemeConfig = {
  presentation?: StirThemePresentationConfig
  showPdf?: boolean
  /**
   * Opens Drupal's edit forms in a panel over the page instead of leaving it.
   * Needs Drupal's embedded form display; where it doesn't load, the tab
   * opens the full page as before. Off by default.
   */
  editPanel?: boolean
  showBreadcrumbs?: boolean
  loadingIndicator?: string | false
  container?: ClassValue
  article?: StirThemeArticleConfig
  node?: StirThemeNodeConfig
  sections?: StirThemeSectionsConfig
  navigation?: StirThemeNavigationConfig
  hero?: StirThemeHeroConfig
  routeHero?: StirThemeRouteHeroConfig
  clientComponents?: string[]
  clearLayout?: StirThemeClearLayoutConfig
  linkHub?: StirThemeLinkHubConfig
  socials?: StirThemeSocialConfig[]
  footer?: StirThemeFooterConfig
  media?: StirThemeMediaConfig
  carousel?: StirThemeCarouselConfig
  mediaModal?: StirThemeModalConfig
  overlay?: StirThemeOverlayConfig
  forms?: StirThemeFormsConfig
  webform?: StirThemeWebformConfig
  turnstile?: StirThemeTurnstileConfig
  card?: StirThemeCardConfig
  feature?: StirThemeFeatureConfig
  gradients?: Record<string, ClassValue>
  animations?: StirThemeAnimationsConfig
  pageTransition?: StirThemePageTransitionConfig
  scrollButton?: StirThemeScrollButtonConfig
  /**
   * Render only the page and its layout, without the skip link, route
   * announcer, loading indicator, scroll-to-top button, popup, privacy notice
   * or client components. For an app embedded in another site, which owns
   * those; set at runtime with updateAppConfig(). Default false.
   */
  embedded?: boolean
  error?: StirThemeErrorConfig
  auth?: StirThemeAuthConfig
} & LooseRecord

type ResolvedStirThemeNavigationConfig = StirThemeNavigationConfig & {
  highlight: NonNullable<StirThemeNavigationConfig['highlight']>
  slideover: NonNullable<StirThemeNavigationConfig['slideover']>
}

type ResolvedStirThemeHeroConfig = StirThemeHeroConfig & {
  image: NonNullable<StirThemeHeroConfig['image']>
  text: NonNullable<StirThemeHeroConfig['text']>
  inline: NonNullable<StirThemeHeroConfig['inline']>
  nodeTypes: NonNullable<StirThemeHeroConfig['nodeTypes']>
  front: NonNullable<StirThemeHeroConfig['front']>
}

type ResolvedStirThemeMediaConfig = StirThemeMediaConfig & {
  image: NonNullable<StirThemeMediaConfig['image']> & {
    container: NonNullable<NonNullable<StirThemeMediaConfig['image']>['container']>
  }
  video: NonNullable<StirThemeMediaConfig['video']>
  transitions: Record<string, ClassValue>
  effects: Record<string, ClassValue>
}

type ResolvedStirThemeCarouselConfig = StirThemeCarouselConfig & {
  marqueeRepeat: Record<'horizontal' | 'vertical', number>
  arrows: NonNullable<StirThemeCarouselConfig['arrows']>
}

type ResolvedStirThemeModalConfig = StirThemeModalConfig & {
  description: NonNullable<StirThemeModalConfig['description']>
}

type ResolvedStirThemeWebformConfig = StirThemeWebformConfig & {
  labels: NonNullable<StirThemeWebformConfig['labels']>
}

type ResolvedStirThemeCardConfig = StirThemeCardConfig & {
  sizes: Record<string, ClassValue>
}

type ResolvedStirThemeConfig = StirThemeConfig & {
  showPdf: boolean
  showBreadcrumbs: boolean
  container: ClassValue
  article: Required<StirThemeArticleConfig>
  node: StirThemeNodeConfig
  sections: StirThemeSectionsConfig
  navigation: ResolvedStirThemeNavigationConfig
  hero: ResolvedStirThemeHeroConfig
  routeHero: StirThemeRouteHeroConfig & {
    variants: Partial<Record<RouteHeroVariant | (string & {}), StirThemeRouteHeroVariantConfig>>
  }
  clientComponents: string[]
  clearLayout: Required<StirThemeClearLayoutConfig>
  linkHub: Required<StirThemeLinkHubConfig>
  socials: StirThemeSocialConfig[]
  footer: StirThemeFooterConfig
  media: ResolvedStirThemeMediaConfig
  carousel: ResolvedStirThemeCarouselConfig
  mediaModal: ResolvedStirThemeModalConfig
  overlay: StirThemeOverlayConfig
  forms: StirThemeFormsConfig
  webform: ResolvedStirThemeWebformConfig
  turnstile: StirThemeTurnstileConfig
  card: ResolvedStirThemeCardConfig
  feature: StirThemeFeatureConfig
  gradients: Record<string, ClassValue>
  animations: StirThemeAnimationsConfig
  pageTransition: StirThemePageTransitionConfig & {
    type: StirThemePageTransitionType
    durationMs: number
    cover: StirThemePageCoverConfig
  }
  scrollButton: StirThemeScrollButtonConfig
  error: StirThemeErrorConfig
  auth: StirThemeAuthConfig
}

// Augment `@nuxt/schema`: from Nuxt 4.6, `nuxt/schema` only re-exports it, and
// augmentations of a re-exported interface never reach `useAppConfig()`.
declare module '@nuxt/schema' {
  interface AppConfigInput {
    protectedRoutes?: ProtectedRoutesConfig
    analytics?: AnalyticsConfig
    thirdPartyScripts?: ThirdPartyScriptsConfig
    cmsGlobalSeo?: CmsGlobalSeoConfig & LooseRecord
    colorMode?: ColorModeConfig
    privacyNotice?: PrivacyNoticeConfig
    popup?: PopupConfig
    stirTheme?: StirThemeConfig
  }

  interface AppConfig {
    protectedRoutes: ProtectedRoutesConfig
    analytics: AnalyticsConfig
    thirdPartyScripts: ThirdPartyScriptsConfig
    cmsGlobalSeo: CmsGlobalSeoConfig & LooseRecord
    colorMode: ColorModeConfig
    privacyNotice: PrivacyNoticeConfig
    popup: PopupConfig
    stirTheme: ResolvedStirThemeConfig
  }
}

export {}
