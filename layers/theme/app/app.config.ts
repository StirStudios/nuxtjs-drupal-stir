import { nuxtUiTheme } from './theme/nuxtUi'
import { STIR_PRESENTATION_DEFAULTS } from './utils/presentationDefaults'

export default defineAppConfig({
  colorMode: {
    forced: false,
    preference: 'dark',
    showToggle: false,
    lightRoutes: [],
    darkRoutes: [],
  },

  thirdPartyScripts: {
    allowedOrigins: {
      enzuzo: ['https://app.enzuzo.com'],
    },
  },

  stirTheme: {
    showPdf: false,
    // Drupal's edit forms in a panel over the page (needs Stir Tools' embed).
    editPanel: false,
    showBreadcrumbs: false,

    // Choices editors make in Drupal's Surface and Variant fields. Projects
    // add their own entries; Drupal reads the list from
    // /api/stir/presentation-catalogue.
    presentation: {
      ...STIR_PRESENTATION_DEFAULTS,
      // Tailwind utilities used inside rich text, compiled without the manifest.
      richText: [],
    },

    container: 'mx-auto max-w-(--ui-container) px-4 md:px-5 lg:px-8',
    clientComponents: [],

    article: {
      container: 'max-w-3xl',
    },

    node: {
      // Sites set this to space page content without forking node--page.
      pageContentClass: '',
    },

    // Page sections wake up when they come near the screen on the first load.
    // A section holding one of these wakes at once: the hero, forms (Turnstile
    // needs the head start), and controls whose code loads separately, so a
    // keyboard user's first press is never lost. Sites add their own here.
    sections: {
      hydrateImmediately: [
        'paragraph-hero',
        'paragraph-webform',
        'paragraph-accordion',
        'paragraph-carousel',
        'paragraph-tabs',
        'paragraph-view',
      ],
    },

    auth: {
      backgroundClass: 'bg-muted/50 dark:bg-default',
      showBackgroundDecoration: true,
      submitButton: {
        class: 'min-h-12',
        size: 'xl',
      },
    },

    navigation: {
      mode: 'fixed',
      logo: true,
      brand: true,
      logoClass: 'h-[5rem]',
      // logoScrolledClass: 'h-[4rem]',
      // height: '4rem',
      hidden: false,
      transparentAtTop: false,
      transparentSurface: 'auto',
      base: 'h-auto transform py-3 duration-500',
      background:
        'bg-default/90 dark:bg-default/70 border-none shadow backdrop-blur-md',
      container: 'flex-wrap',
      color: 'primary',
      variant: 'link',
      ui: {},
      contentOrientation: 'horizontal',
      desktopLayout: 'default',
      desktopBreakpoint: 'lg',
      logoMenuMarker: '--logo--',
      toggleDirection: 'right',
      toggleIcon: 'size-7',
      toggleTransparentClass: '',
      toggleClass: '',
      toggleVariant: 'ghost',
      toggleColor: 'neutral',
      toggleComponent: '',
      actionsComponent: '',
      actionItems: [],
      header: '',
      splitLogo: {
        center: 'flex-1 items-center justify-center',
        container: 'relative',
        desktopNav: 'hidden lg:flex',
        leftNav: 'app-nav app-nav-left',
        logoLink:
          'app-logo-link mx-4 inline-flex shrink-0 items-center lg:mx-8',
        mobileLogo: 'lg:hidden',
        mobileLeft: 'flex items-center gap-1.5 lg:hidden',
        right: 'lg:absolute lg:right-4',
        rightNav: 'app-nav app-nav-right',
      },
      highlight: {
        show: false,
        color: 'primary',
      },
      slideover: {
        logo: true,
        angle: false,
        angleDeg: 35,
        angleOffsetX: '1.5rem',
        link: 'text-default hover:text-highlighted hover:before:bg-elevated/60 data-[active]:text-primary data-[active]:before:bg-primary/10 min-h-12 justify-start rounded-lg px-4 py-3 text-start text-base font-medium before:rounded-lg sm:text-lg',
        list: 'w-full space-y-1.5',
        body: 'flex flex-col',
        content: '',
        portal: true,
        overlay: true,
        unmountOnHide: true,
      },
    },

    hero: {
      actions: 'flex flex-wrap gap-x-6 gap-y-3 [&>div]:w-auto',
      base: 'hero flex items-center justify-center overflow-hidden',
      mediaAppearance: 'dark text-default',
      // Below lg a long intro can outgrow the hero, so it clears the fixed
      // header (--ui-header-height) as a hero without media does.
      mediaSpacing: 'mb-12 min-h-[22rem] pt-[calc(var(--ui-header-height)_+_1rem)] pb-10 lg:mb-20 lg:min-h-[35rem] lg:py-0',
      // Clears the fixed header (--ui-header-height, published by the header)
      // plus a gap; lg keeps the former 13.5rem floor.
      noMediaSpacing:
        'pt-[calc(var(--ui-header-height)_+_1rem)] lg:pt-[max(calc(var(--ui-header-height)_+_1rem),13.5rem)]',
      noMediaFallback:
        'dark text-default bg-linear-to-b from-neutral-900 via-neutral-800 to-black/70',
      overlay:
        'after:absolute after:inset-0 after:z-auto after:bg-linear-to-b after:from-black/80 after:via-black/50 after:to-black/10',
      isFront: 'h-screen',
      image: {
        base: 'absolute min-h-full w-auto max-w-none min-w-full',
        isFront: 'object-cover',
        section: 'absolute inset-0 size-full object-cover',
      },
      text: {
        heading: 'mb-0',
        base: 'relative z-10 w-full items-center p-5 text-center [&>*]:max-w-4xl',
        isFront: 'absolute bottom-0 left-0 p-10 lg:p-24',
      },
      // Header clearance for a hidden title with no hero content; lg keeps the
      // former 7.5rem floor.
      hide: 'pt-[calc(var(--ui-header-height)_-_0.25rem)] lg:pt-[max(calc(var(--ui-header-height)_-_0.25rem),7.5rem)]',
      // Under a sticky header (navigation.mode or modeRoutes) the header takes
      // its own space, so the hero clears nothing. A site that styles the
      // sticky hero sets these, not the plain keys above.
      sticky: {
        mediaSpacing: 'mb-12 min-h-[22rem] lg:mb-20 lg:min-h-[35rem]',
        noMediaSpacing: 'pt-10',
        hide: 'pt-10',
      },
      backdrop: '',
      inline: {
        base: 'mx-auto w-full max-w-(--ui-container) px-4 sm:px-6 lg:px-8',
        text: 'mx-auto max-w-4xl p-5 text-center',
      },
      nodeTypes: {},
      front: {
        subtitle: 'replace',
        subtitleClass: '',
        logo: '',
        showText: true,
      },
    },

    routeHero: {
      enabled: false,
      elements: [],
      imageSelection: 'first',
      parallax: true,
      routes: [],
      base: 'route-hero relative isolate',
      band: 'route-hero-band isolate overflow-hidden',
      surface: 'bg-linear-to-b from-neutral-900 via-neutral-800 to-black',
      visual: 'absolute inset-x-0 top-0 -z-10 h-[calc(100%+7rem)]',
      image: 'inset-0 h-full! w-full! object-cover!',
      overlay:
        'pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-black/80 via-black/50 to-black/20',
      container:
        'relative z-10 mx-auto w-full max-w-(--ui-container) px-4 md:px-5 lg:px-8',
      content: 'flex flex-col gap-[var(--stir-content-action-gap,1.5rem)]',
      eyebrow: 'mb-0 text-sm font-semibold tracking-[0.1em] uppercase',
      title: 'mb-0 text-balance',
      description: 'mb-0 max-w-3xl text-lg text-balance',
      actions: 'flex flex-wrap gap-x-6 gap-y-3',
      variants: {
        cover: {
          base: 'dark text-default flex min-h-[max(32rem,85dvh)] items-center py-24',
          band: 'absolute inset-0 -z-10',
          content: 'max-w-4xl items-start text-start',
        },
        simple: {
          base: 'dark text-default flex min-h-[22rem] items-end pt-32 pb-16 lg:min-h-[28rem] lg:pt-40',
          band: 'absolute inset-0 -z-10',
          content: 'items-center text-center [&>*]:max-w-4xl',
        },
        overlap: {
          band: 'relative min-h-[20rem] sm:min-h-[24rem] md:min-h-[34rem]',
          container: '-mt-32 pb-8 md:-mt-64 md:pb-12',
          content:
            'bg-default text-default mx-auto max-w-4xl rounded-xl p-6 shadow-xl md:p-10',
        },
      },
    },

    clearLayout: {
      // Keeps Clear visually blank; set title classes to show the page title.
      title: 'sr-only',
    },

    linkHub: {
      root: 'bg-default text-default relative flex min-h-dvh flex-col overflow-hidden',
      backgroundImage: 'absolute inset-0 z-0 size-full object-cover',
      backgroundOverlay:
        'after:bg-default/75 after:pointer-events-none after:absolute after:inset-0 after:z-[1] after:content-[\'\']',
      main: 'relative z-10 flex flex-1 items-center py-10 sm:py-14',
      container: 'flex w-full flex-col items-center',
      logoLink:
        'outline-primary mx-4 mb-8 inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4',
      logo: '',
      heading: 'mx-4 mb-6 text-center text-xl leading-7',
      content: 'w-full',
      contact: 'mt-10 flex flex-col items-center gap-3 px-4 text-center',
      socials: 'flex flex-wrap items-center justify-center gap-3',
      email:
        'hover:text-primary break-all underline underline-offset-4 transition-colors',
    },

    footer: {
      layout: 'default',
      requireSiteName: false,
      rights: '',
      base: 'bg-accented text-default dark:bg-muted/50 mt-12 py-8 text-sm sm:py-10 lg:mt-20',
      container: 'flex flex-col gap-y-8 lg:flex-row lg:gap-y-0',
      content: 'flex flex-col items-center justify-center gap-3 text-center',
      centerSlot: 'order-3 lg:order-2',
      left: 'flex flex-col items-center gap-3 text-center text-sm leading-relaxed lg:items-start lg:text-left',
      leftSlot: 'order-1',
      right:
        'flex flex-col items-center gap-3 text-center lg:items-end lg:text-right',
      rightSlot: 'order-2 lg:order-3',
      copyright: 'mb-0',
      email: 'break-all',
      footerLinks: '',
      logo: 'h-16 w-auto',
      menu: '',
      menuItem: 'min-w-0 py-0',
      menuList: 'flex flex-wrap justify-center',
      poweredBy: 'mb-0',
      showCopyright: true,
      showEmail: true,
      showFooterRegion: true,
      showLogo: true,
      showMenu: true,
      showPoweredBy: true,
      showSlogan: false,
      showSocials: true,
      showSubFooterRegion: true,
      slogan: 'mb-2',
      socialIcon: '',
      socials: 'flex flex-wrap items-center justify-center gap-3',
    },

    media: {
      base: 'relative h-full w-full overflow-hidden object-cover',
      heights: {
        natural: '',
        small: 'h-[clamp(16rem,28vw,26rem)]',
        break: 'h-[clamp(20rem,40vw,40rem)]',
        feature: 'h-[min(clamp(28rem,56vw,52rem),85svh)]',
      },
      image: {
        format: 'webp',
        quality: 75,
        // The theme container (container above, and --ui-container: 96rem in
        // main.css) in px, so image sizes follow the layout. Keep in step
        // when overriding either.
        container: {
          maxWidth: 1536,
          padding: { default: 16, md: 20, lg: 32 },
        },
        // media.heights as numbers (px, vw, svh) for sizing cover-cropped
        // images and for heroes' minimum heights; keep in step with those
        // classes when overriding them (a test checks the defaults).
        coverHeights: {
          small: { min: 256, vw: 28, max: 416 },
          break: { min: 320, vw: 40, max: 640 },
          feature: { min: 448, vw: 56, max: 832, maxSvh: 85 },
          // Hero heights follow their content, so this is a generous
          // estimate of a section or front hero's height.
          hero: { min: 672, vw: 40, max: 800 },
        },
      },
      rounded: 'rounded-xl',
      galleryReveal: 'fade',
      video: {
        loadMinWidth: 0,
        loadStrategy: 'after-load',
        wrapper: 'w-full',
      },

      transitions: {
        fast: 'duration-300',
        slow: 'duration-700',
      },

      effects: {
        scale: 'group-hover:scale-105 group-hover/blog-post:scale-105',
      },
    },

    carousel: {
      marqueeRepeat: { horizontal: 2, vertical: 4 },
      padding: 'pb-12',
      root: '',
      arrows: {
        prev: { color: 'neutral', variant: 'outline', size: 'xl' },
        next: { color: 'neutral', variant: 'outline', size: 'xl' },
        prevIcon: 'i-lucide-chevron-left',
        nextIcon: 'i-lucide-chevron-right',
      },
    },

    mediaModal: {
      title: true,
      description: {
        media: true,
      },
    },

    overlay: {
      portal: true,
    },

    card: {
      base: 'relative isolate overflow-hidden rounded-xl bg-black/80 p-5 text-white sm:p-20 dark:bg-black',
      effect:
        'absolute top-1/2 left-1/2 z-0 aspect-[1155/678] -translate-x-1/2 -translate-y-1/2 opacity-40 blur-3xl',
      sizes: {
        default: 'w-[72rem]',
        compact: 'w-[120%] opacity-35',
      },
      defaultGradient: '1',
    },

    // Nuxt UI page-card effects for Feature cards, e.g. { spotlight: true }.
    feature: {},

    gradients: {
      1: 'bg-linear-to-tr from-[#f35b0f] to-[#6b4ef2]',
      2: 'bg-linear-to-r from-[#fde047] via-[#facc15] to-[#2563eb]',
      3: 'bg-linear-to-b from-[#166534] via-[#22c55e] to-[#38bdf8]',
      4: 'bg-linear-to-br from-[#0f172a] via-[#1d4ed8] to-[#38bdf8]',
      5: 'bg-linear-to-tr from-[#22d3ee] via-[#38bdf8] to-[#a855f7]',
      6: 'bg-linear-to-r from-[#111827] via-[#dc2626] to-[#f59e0b]',
    },

    animations: {
      once: true,
      reveal: {
        durationMs: 850,
        distancePx: 50,
        staggerMs: 110,
        ease: [0.22, 1, 0.36, 1],
        // Share of a block that must be inside the trigger line (rootMargin)
        // before it reveals; 0 reveals as soon as any of it crosses.
        threshold: 0,
        rootMargin: '0px 0px -10% 0px',
      },
    },

    // Page transitions; see docs/stir-theme-config.md.
    pageTransition: {
      type: 'crossfade',
      durationMs: 150,
      cover: {},
    },

    scrollButton: {
      enabled: true,
      base: 'fixed bottom-4 left-4 z-50 rounded-full p-2 shadow-md transition-opacity duration-300',
      icon: 'i-lucide-arrow-up',
      variant: 'solid',
      showAtScrollY: 200,
    },

    error: {
      label: 'Back to home',
      color: 'primary',
      size: 'xl',
      icon: 'i-lucide-arrow-left',
      variant: 'solid',
    },
  },

  ui: nuxtUiTheme,
})
