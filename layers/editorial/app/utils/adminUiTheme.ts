import type { ThemeProps } from '@nuxt/ui/components/Theme.vue'

type AdminUiProps = NonNullable<ThemeProps['props']>

export type EditorialTaskLink = {
  label: string
  to: string
  icon: string | null
  tooltip: boolean
  class?: string
  active?: boolean
  onSelect?: (event: Event) => void
}

// Drupal task and account links keyed by URL shape, which, unlike their
// labels, does not change with the site language. Suffix matches also cover
// language-prefixed paths such as /fr/node/1/edit.
const ADMIN_LINK_ICONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(?:^|\/)ce-api(?:\/|$)/, 'i-lucide-code-xml'],
  [/\/edit$/, 'i-lucide-square-pen'],
  [/\/delete$/, 'i-lucide-trash'],
  [/\/revisions$/, 'i-lucide-history'],
  [/(?:^|\/)(?:entity_clone|clone)\/|\/quick_clone$/, 'i-lucide-copy'],
  [/\/export$/, 'i-lucide-file-up'],
  [/\/settings$/, 'i-lucide-settings'],
  [/\/(?:user|auth)\/logout$/, 'i-lucide-log-out'],
  [/\/(?:user|auth)\/login$/, 'i-lucide-log-in'],
  [/\/user(?:\/\d+)?$/, 'i-lucide-circle-user'],
]

/**
 * Returns the icon for a Drupal admin link, or null when it has no known shape.
 */
export function adminLinkIcon(url: string): string | null {
  let path: string

  try {
    path = new URL(url, 'http://drupal.invalid').pathname.replace(/\/+$/, '')
  }
  catch {
    return null
  }

  return ADMIN_LINK_ICONS.find(([pattern]) => pattern.test(path))?.[1] ?? null
}

/**
 * Marks the active task, which on a frontend page is Drupal's View tab, as
 * unpublished.
 */
export function withUnpublishedTask(
  links: EditorialTaskLink[],
  published: unknown,
): EditorialTaskLink[] {
  if (published !== false) return links

  return links.map((link) =>
    link.active === true
      ? {
          ...link,
          label: 'Unpublished',
          icon: 'i-lucide-eye-off',
          class: 'admin-ui-unpublished-link',
        }
      : link,
  )
}

// Panels render at the end of the body and take their stacking order from
// their content's z-index: z-70 puts them over the edit outline (z-45) and
// the dock (z-60), below a block's edit tab (z-100).
export const adminUiTheme = {
  navigationMenu: {
    root: 'admin-ui admin-ui-scope admin-ui-nav-root h-9 rounded-full',
    viewportWrapper: 'absolute bottom-full top-auto mb-2 left-0 flex w-full',
    list: 'isolate',
    item: 'relative',
    link: 'admin-ui-nav-link before:bg-transparent text-sm font-normal',
    linkLabel: 'sr-only lg:not-sr-only lg:block whitespace-nowrap',
    linkLeadingIcon:
      'size-4 text-current group-hover:text-current group-data-[state=open]:text-current',
    linkTrailingIcon:
      'size-4 text-current group-hover:text-current group-data-[state=open]:text-current transition-transform duration-200',
    viewport:
      'relative overflow-hidden rounded-md admin-ui-nav-surface shadow-md',
    content: 'w-max min-w-36 max-w-72 rounded-md admin-ui-nav-surface p-1',
    childList: 'space-y-0.5 ms-0 border-0',
    childItem: '',
    childLink: 'admin-ui-nav-child-link items-center',
    childLinkIcon:
      'size-4 text-current group-hover:text-current group-aria-[current=page]:text-current',
    childLinkLabel: 'truncate',
  },
  button: {
    base: 'admin-ui-btn-base',
    leadingIcon: 'text-current',
    trailingIcon: 'text-current',
  },
  card: {
    header: 'admin-ui-card-header',
    body: 'admin-ui-card-body',
    footer: 'admin-ui-card-footer',
  },
  formField: {
    container: 'mt-2',
    label: 'admin-ui-form-label',
    description: 'admin-ui-form-description',
  },
  fieldGroup: {
    base: 'admin-ui-field-group',
  },
  tooltip: {
    content: 'admin-ui admin-ui-scope admin-ui-tooltip-content z-70',
    arrow: 'admin-ui-tooltip-arrow',
    text: 'admin-ui-tooltip-text',
  },
  popover: {
    content: 'admin-ui admin-ui-scope admin-ui-popover z-70',
    arrow: 'admin-ui-tooltip-arrow',
  },
  select: {
    base: 'admin-ui-popover-control ring-default',
    value: 'admin-ui-control-value',
    placeholder: 'admin-ui-control-value',
    content: 'admin-ui admin-ui-scope admin-ui-popover z-70',
  },
  selectMenu: {
    base: 'admin-ui-popover-control ring-default',
    value: 'admin-ui-control-value',
    placeholder: 'admin-ui-control-value',
    content: 'admin-ui admin-ui-scope admin-ui-popover z-70',
  },
  switch: {
    base: 'admin-ui-switch-track',
    thumb: 'admin-ui-switch-thumb',
  },
  modal: {
    overlay: 'admin-ui-modal-overlay',
    content: 'admin-ui admin-ui-scope admin-ui-modal',
    title: 'admin-ui-modal-title',
  },
  skeleton: {
    base: 'admin-ui-skeleton',
  },
  editor: {
    root: 'admin-ui-editor-root',
  },
  editorToolbar: {
    separator: 'bg-[var(--admin-border)]',
  },
  separator: {
    border: 'bg-[var(--admin-border)]',
  },
} as const

export const adminUiProps = {
  button: {
    color: 'neutral',
    size: 'sm',
    variant: 'ghost',
  },
  card: {
    variant: 'outline',
  },
  radioGroup: {
    color: 'primary',
    size: 'sm',
  },
  select: {
    color: 'neutral',
    size: 'sm',
    variant: 'outline',
  },
  selectMenu: {
    color: 'neutral',
    size: 'sm',
    variant: 'outline',
  },
  switch: {
    color: 'primary',
    size: 'sm',
  },
} as const satisfies AdminUiProps
