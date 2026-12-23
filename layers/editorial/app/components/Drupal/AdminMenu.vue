<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import type { AdminMenuResponse } from '../../../shared/types/adminMenu'

type ResolvedLink = { to: string; onSelect?: (event: Event) => void }

const props = defineProps<{
  // One key per editor, so an account switch loads its own menu.
  userKey: string
  // The editor bar's own link handling: Drupal URL plus return destination.
  resolveLink: (url: string) => ResolvedLink
  // The environment's name outside production, matching the bar's red icon.
  environment?: string
}>()

const open = defineModel<boolean>('open', { default: false })

// The panel is teleported out of the tabs, so it carries the admin scope
// itself: the layer's fixed palette and font, whatever the site's theme.
useAdminUiStyles()

const panelUi = {
  overlay: 'admin-ui-modal-overlay',
  content: 'admin-ui admin-ui-scope admin-ui-modal admin-ui-panel max-w-64 sm:max-w-64 border-y-0 border-s-0',
  header: 'min-h-0 px-4 py-3 sm:px-4',
  title: 'admin-ui-modal-title admin-ui-menu-title',
  description: 'sr-only',
  body: 'p-2 sm:p-2',
  // Centred on the compact header's title line.
  close: 'top-2 end-2',
}
const menuUi = {
  link: 'admin-ui-nav-link text-sm font-normal',
  linkLeadingIcon: 'size-4 text-current',
  linkTrailingIcon: 'size-4',
  childList: 'ms-4',
  childLink: 'admin-ui-nav-child-link',
}

const HELP_PATH = /\/admin\/get-help$/

// Section icons keyed by Drupal's admin paths, which do not change with the
// site language.
const SECTION_ICONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\/admin\/dashboard$/, 'i-lucide-layout-dashboard'],
  [/\/admin\/content$/, 'i-lucide-file-text'],
  [/\/admin\/structure$/, 'i-lucide-blocks'],
  [/\/admin\/appearance$/, 'i-lucide-palette'],
  [/\/admin\/modules$/, 'i-lucide-puzzle'],
  [/\/admin\/config$/, 'i-lucide-settings'],
  [/\/admin\/people$/, 'i-lucide-users'],
  [/\/admin\/reports$/, 'i-lucide-chart-line'],
  [HELP_PATH, 'i-lucide-life-buoy'],
]

const sectionIcon = (url: string): string =>
  SECTION_ICONS.find(([pattern]) => pattern.test(url))?.[1] ?? 'i-lucide-folder'

const { data, error, status, execute } = useFetch<AdminMenuResponse>(
  '/api/admin-menu',
  {
    key: computed(() => `editorial-admin-menu--${props.userKey}`),
    server: false,
  },
)

// The panel opens from a bar item, not a dialog trigger, so it remembers what
// had focus and returns it there on close.
let returnFocus: HTMLElement | null = null

// The help button needs the menu with the page, so opening only retries a
// failed load.
watch(open, (isOpen) => {
  if (!isOpen) return
  returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  if (status.value === 'error') void execute()
})

// Drupal lists Get help (Stir Help) only for accounts that may use it.
const helpUrl = computed(() => {
  const help = data.value?.sections.find(({ url }) => HELP_PATH.test(url))

  return help && props.resolveLink(help.url).to
})

const content = {
  onCloseAutoFocus: (event: Event) => {
    event.preventDefault()
    returnFocus?.focus()
  },
}

// As in Drupal's own sidebar: content types sit directly under Create, and
// the other entity types open as groups.
const createItem = computed<NavigationMenuItem | undefined>(() => {
  const children = (data.value?.create ?? []).flatMap<NavigationMenuItem>(({ id, title, links }) => {
    const linkItems = links.map(link => ({ label: link.title, ...props.resolveLink(link.url) }))

    return id === 'node' ? linkItems : [{ label: title, children: linkItems }]
  })

  return children.length ? { label: 'Create', icon: 'i-lucide-plus', children } : undefined
})

const sectionItems = computed<NavigationMenuItem[]>(() =>
  (data.value?.sections ?? []).map((section) => {
    const sectionLink = props.resolveLink(section.url)

    if (!section.children.length) {
      return { label: section.title, icon: sectionIcon(section.url), ...sectionLink }
    }

    return {
      label: section.title,
      icon: sectionIcon(section.url),
      children: [
        { label: `All ${section.title.toLowerCase()}`, ...sectionLink },
        ...section.children.map((child) => ({
          label: child.title,
          description: child.description || undefined,
          ...props.resolveLink(child.url),
        })),
      ],
    }
  }),
)

const items = computed(() => createItem.value
  ? [createItem.value, ...sectionItems.value]
  : sectionItems.value)
</script>

<template>
  <USlideover
    v-model:open="open"
    :close="{ ui: { leadingIcon: 'size-4' } }"
    :content="content"
    description="Drupal's administration sections. Each link opens in Drupal."
    side="left"
    title="Drupal CMS"
    :ui="panelUi"
  >
    <template #title>
      <span class="flex items-center gap-1.5">
        <UIcon
          aria-hidden="true"
          :class="['size-4', environment && 'admin-ui-env-icon']"
          name="i-lucide-layout-dashboard"
        />
        Drupal CMS
        <span v-if="environment" class="sr-only">({{ environment }})</span>
      </span>
    </template>
    <template #body>
      <p v-if="status === 'pending'" class="px-2 text-sm text-muted" role="status">
        Loading the administration menu…
      </p>
      <p v-else-if="error" class="px-2 text-sm text-error" role="alert">
        The administration menu could not be loaded.
      </p>
      <UNavigationMenu
        v-else
        aria-label="Drupal administration sections"
        :items="items"
        orientation="vertical"
        type="single"
        :ui="menuUi"
      />
    </template>
  </USlideover>
  <!-- The same ? button as Drupal's administration pages. It stays usable over
       an open dialog: the dialog neither sees the press as one outside it, which
       would close it, nor loses focus. The new tab keeps the page, and any open
       dialog, as it was to describe or take a screenshot of. -->
  <Teleport v-if="helpUrl" to="body">
    <a
      aria-label="Get help (opens in a new tab)"
      class="admin-ui admin-ui-scope admin-ui-help-button"
      :href="helpUrl"
      rel="noopener"
      target="_blank"
      title="Get help"
      @mousedown.prevent
      @pointerdown.stop
    >?</a>
  </Teleport>
</template>
