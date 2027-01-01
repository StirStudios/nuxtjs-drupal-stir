const materialControlBase =
  'rounded-none border-0! border-b-2! border-b-accented bg-transparent px-0! outline-hidden! ring-0! transition-colors focus:outline-hidden! focus:ring-0! focus-visible:border-b-primary focus-visible:outline-hidden! focus-visible:ring-0! aria-invalid:border-b-error! aria-invalid:ring-0! dark:border-b-default dark:aria-invalid:border-b-error!'

export const materialTextControl = `text-highlighted ${materialControlBase}`
export const materialSelectControl = `${materialTextControl} min-h-12 py-3!`
export const materialButton = `text-muted ${materialControlBase} min-h-12 w-full justify-start gap-2 py-3 text-base font-normal`

export const nuxtUiTheme = {
  colors: {
    primary: 'lime',
    neutral: 'zinc',
  },

  accordion: {
    slots: {
      body: 'text-base',
    },
  },

  button: {
    variants: {
      size: {
        '2xl': {
          base: 'gap-2 px-10 py-3 text-base',
        },
      },
      variant: {
        material: materialButton,
      },
    },
  },

  carousel: {
    variants: {
      orientation: {
        horizontal: {
          container: '-ms-0 flex-row',
          item: 'ps-0',
          prev: '!start-5 top-1/2 hidden -translate-y-1/2 opacity-0 transition-opacity md:inline-flex',
          next: '!end-5 top-1/2 hidden -translate-y-1/2 opacity-0 transition-opacity md:inline-flex',
        },
      },
    },
  },

  formField: {
    slots: {
      container: 'mt-1',
      error: 'mt-1 text-start text-error',
    },
  },

  input: {
    variants: {
      variant: {
        material: materialTextControl,
      },
    },
    defaultVariants: {
      size: 'xl',
    },
  },

  select: {
    variants: {
      variant: {
        material: materialSelectControl,
      },
    },
    defaultVariants: {
      size: 'xl',
    },
  },

  selectMenu: {
    variants: {
      variant: {
        material: materialSelectControl,
      },
    },
    defaultVariants: {
      size: 'xl',
    },
  },

  inputNumber: {
    variants: {
      variant: {
        material: materialTextControl,
      },
    },
    defaultVariants: {
      size: 'xl',
    },
  },

  navigationMenu: {
    variants: {
      orientation: {
        horizontal: {
          // Reka UI before 2.13.1 drops a dropdown's links as soon as one is
          // clicked, before the panel's closing animation ends
          // (unovue/reka-ui#3640). Not `hidden`: without the animation, the
          // closed panel would never unmount. Remove once Nuxt UI, which pins
          // its own Reka UI version, moves past 2.11.
          viewport: 'empty:invisible',
        },
      },
    },
  },

  modal: {
    slots: {
      title: 'text-xl font-semibold',
    },
  },

  // Bottom toasts sit above the workspace preview bar, which publishes its
  // height (0 when it is not shown).
  toaster: {
    compoundVariants: [{
      position: ['bottom-left', 'bottom-center', 'bottom-right'],
      class: { viewport: 'bottom-[calc(1rem+var(--stir-preview-bar-height,0px))]' },
    }] as { position: string[], class: { viewport: string } }[],
  },

  textarea: {
    variants: {
      variant: {
        material: materialTextControl,
      },
    },
    defaultVariants: {
      size: 'xl',
    },
  },
} as const
