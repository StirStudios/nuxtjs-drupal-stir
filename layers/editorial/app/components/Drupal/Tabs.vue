<script setup lang="ts">
import { useEventListener, useMediaQuery } from '@vueuse/core'
import type {
  StirDrupalLocalTask,
  StirDrupalLocalTasks,
} from '#stir/types'
import { getDrupalOrigin, toDrupalUrl } from '#stir/utils/drupalUrl'
import { withEditorDestination } from '#stir/utils/layoutEditLinks'
import {
  adminUiProps,
  adminUiTheme,
  type EditorialTaskLink,
  adminLinkIcon,
  withUnpublishedTask,
} from '../../utils/adminUiTheme'

const { getPage, useMenu } = useStirDrupalCe()

// The admin tools float as a dock at the bottom and fold to one button,
// so the page never makes room for them. A cookie remembers the choice, so
// the server renders each page with the dock already open or folded.
const dockOpen = useCookie<boolean>('stir-admin-dock-open', {
  default: () => true,
  maxAge: 60 * 60 * 24 * 365,
  sameSite: 'lax',
})
// The menu clips while it slides, then lets its dropdowns out once open.
const dockSettled = ref(dockOpen.value)

watch(dockOpen, () => {
  dockSettled.value = false
})

useEventListener('keydown', (event: KeyboardEvent) => {
  if ((event.metaKey || event.ctrlKey) && event.key === '.') {
    event.preventDefault()
    dockOpen.value = !dockOpen.value
  }
})

useAdminUiStyles()
const page = getPage()
const route = useRoute()
const requestUrl = useRequestURL()
const config = useRuntimeConfig()

// A page the site builds in Nuxt has no Drupal page user, so the signed-in
// session names the account there.
const session = useOptionalAuthSession()
const user = computed(() => page.value?.current_user || null)
const accountLabel = computed(() =>
  user.value?.name || session?.user.value?.name || 'Account',
)
const accountIcon = computed(() => {
  const picture = session?.user.value?.picture

  return picture
    ? { avatar: { src: picture, alt: '' } }
    : { icon: 'i-lucide-circle-user' }
})
const {
  adminDashboardUrl,
  hasAdminMenuAccess,
  hasEditorialAccess,
  isAuthenticated,
} = usePageContext()

type LocalTask = StirDrupalLocalTask
type LocalTasks = StirDrupalLocalTasks
type MenuLink = EditorialTaskLink
type AccountMenuItem = { title?: string; relative?: string; url?: string }

const getValidTo = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()

  return trimmed.length ? trimmed : null
}

const isCompactTabs = useMediaQuery('(max-width: 1023px)')
const frontendReturnUrl = computed(() =>
  new URL(route.fullPath, requestUrl.origin).toString(),
)

const navigateAdminLink = (event: Event, destination: string) => {
  const originalEvent =
    event instanceof CustomEvent && event.detail?.originalEvent instanceof Event
      ? event.detail.originalEvent
      : event

  if (
    originalEvent instanceof MouseEvent &&
    (originalEvent.metaKey ||
      originalEvent.ctrlKey ||
      originalEvent.shiftKey ||
      originalEvent.altKey)
  ) {
    return
  }

  originalEvent.preventDefault()

  if (!import.meta.client) return
  // The page's Edit task opens in the side panel, like the page's edit tabs.
  if (/\/edit$/.test(new URL(destination, requestUrl.origin).pathname) && editPanel.open(destination)) return
  window.location.assign(destination)
}

const getAdminLinkSelectHandler = (destination: string) => {
  const destinationOrigin = new URL(destination, requestUrl.origin).origin

  return destinationOrigin === drupalOrigin.value
    ? (event: Event) => navigateAdminLink(event, destination)
    : undefined
}

// Drupal's page data stays in state after a client navigation to a page the
// site builds in Nuxt (for example /instructors): its tasks and published
// state belong to the last Drupal page, so they show only on a Drupal page.
const onDrupalPage = computed(() => route.meta.drupalPage === true)

const tabs = computed<LocalTasks>(() => {
  const localTasks = onDrupalPage.value ? page.value?.local_tasks : null

  return {
    primary: Array.isArray(localTasks?.primary) ? localTasks.primary : [],
    secondary: Array.isArray(localTasks?.secondary) ? localTasks.secondary : [],
  }
})

const localTaskLinks = computed(() =>
  tabs.value.primary
    .map((tab: LocalTask): MenuLink | null => {
      const rawTo = getValidTo(tab.url)

      if (!rawTo) return null

      const to = normalizeAdminUrl(rawTo)

      return {
        label: tab.label,
        to,
        // The active task on a frontend page is Drupal's View tab.
        icon: tab.active === true ? 'i-lucide-eye' : adminLinkIcon(to),
        tooltip: isCompactTabs.value,
        active: tab.active === true,
        onSelect: getAdminLinkSelectHandler(to),
      }
    })
    .filter((tab): tab is MenuLink => tab !== null),
)

const editorialTaskLinks = computed(() =>
  withUnpublishedTask(localTaskLinks.value, onDrupalPage.value ? page.value?.published : undefined),
)

const currentUserId = computed(() =>
  String(user.value?.id ?? user.value?.uid ?? session?.user.value?.uid ?? 'anon'),
)
// One cached menu per editor: the key changes when Drupal's answer about who
// is looking changes, so an account switch gets its own menu. A key already in
// hand is never cleared or re-fetched, including by a second bar instance.
const accountMenuKey = computed(() =>
  hasEditorialAccess.value && isAuthenticated.value ? currentUserId.value : '',
)

const {
  data: rawAccountMenu,
  error: accountMenuError,
  execute: executeAccountMenu,
  status: accountMenuStatus,
} = useMenu<AccountMenuItem>('account', {
  key: computed(() => `menu-account--${accountMenuKey.value}`),
  immediate: false,
  server: false,
})
const drupalOrigin = computed(() =>
  getDrupalOrigin(config.public),
)

const normalizeAdminUrl = (value: string): string => {
  const trimmed = value.trim()
  const normalizedPath = (() => {
    if (trimmed.startsWith('/')) {
      const [path = ''] = trimmed.split('?')

      return path
    }

    try {
      const url = new URL(trimmed)

      return url.pathname
    } catch {
      return trimmed || '/'
    }
  })()

  if (
    normalizedPath === '/user/logout' ||
    normalizedPath.endsWith('/user/logout')
  ) {
    return '/auth/logout'
  }

  if (
    normalizedPath === '/user/login' ||
    normalizedPath.endsWith('/user/login')
  ) {
    return '/auth/login'
  }

  if (
    normalizedPath === '/user/password' ||
    normalizedPath.endsWith('/user/password')
  ) {
    return '/auth/password'
  }

  if (normalizedPath === '/user' || normalizedPath.endsWith('/user')) {
    return '/account/settings'
  }

  return withEditorDestination(
    toDrupalUrl(value, drupalOrigin.value),
    frontendReturnUrl.value,
  )
}

const accountMenu = computed<MenuLink[]>(() =>
  rawAccountMenu.value
    .map((item: AccountMenuItem): MenuLink | null => {
      const label = item.title || ''
      const rawTo = getValidTo(item.relative || item.url)

      if (!label || !rawTo) return null

      const to = normalizeAdminUrl(rawTo)

      return {
        label,
        to,
        icon: adminLinkIcon(to),
        tooltip: isCompactTabs.value,
        onSelect: getAdminLinkSelectHandler(to),
      }
    })
    .filter((item): item is MenuLink => item !== null),
)

const loadAccountMenu = async () => {
  if (
    accountMenuStatus.value === 'pending' ||
    accountMenuStatus.value === 'success'
  ) {
    return
  }

  try {
    await executeAccountMenu()

    if (accountMenuError.value) {
      console.error('Failed to fetch account menu:', accountMenuError.value)
    }
  } catch (error) {
    console.error('Failed to fetch account menu:', error)
  }
}

watch(
  accountMenuKey,
  (key) => {
    if (key) void loadAccountMenu()
  },
  { immediate: import.meta.client },
)

// Editorial tabs persist across route changes. Retry a failed upstream menu
// request when navigation gives the user another opportunity to load it.
watch(
  () => route.fullPath,
  () => {
    if (accountMenuKey.value) void loadAccountMenu()
  },
)

// Drupal's administration sections, in a panel loaded the first time it opens.
const adminMenuOpen = ref(false)
const resolveAdminMenuLink = (url: string) => {
  const to = normalizeAdminUrl(url)

  return { to, onSelect: getAdminLinkSelectHandler(to) }
}

// Outside production the bar's first item and the admin menu's title show
// a red icon and name the environment, since colour alone is not enough.
// Only admins see this bar, so clients reviewing a development site never
// see it.
const environment = String(config.public.environment)
const environmentName = environment === 'production'
  ? ''
  : `${environment.charAt(0).toUpperCase()}${environment.slice(1)}`

const links = computed(() => {
  const dashboard = adminDashboardUrl.value
  const markEnvironment = (label: string) => environmentName
    ? {
        'aria-label': `${label} (${environmentName})`,
        'tooltip': { text: `${label} · ${environmentName}` },
        'ui': {
          linkLeadingIcon: 'admin-ui-env-icon',
          linkLeadingAvatar: 'admin-ui-env-avatar',
        },
      }
    : {}
  const drupalCms = {
    label: 'Drupal',
    icon: 'i-lucide-layout-dashboard',
    tooltip: isCompactTabs.value,
    ...markEnvironment('Drupal'),
  }
  // Accounts Drupal serves its administration menu get the menu, which leads
  // with the dashboard; others get the dashboard Drupal allows, or no item.
  const baseLinks = hasAdminMenuAccess.value
    ? [[{
        ...drupalCms,
        onSelect: () => {
          adminMenuOpen.value = true
        },
      }]]
    : dashboard
      ? [[{
          ...drupalCms,
          to: normalizeAdminUrl(dashboard),
          onSelect: getAdminLinkSelectHandler(normalizeAdminUrl(dashboard)),
        }]]
      : []

  const tasks = editorialTaskLinks.value.length
    ? [editorialTaskLinks.value]
    : []
  const accountTo = normalizeAdminUrl('/user')
  const accountItem = accountMenu.value.length
    ? {
        label: accountLabel.value,
        ...accountIcon.value,
        tooltip: isCompactTabs.value,
        children: accountMenu.value,
        ...(baseLinks.length ? {} : markEnvironment(accountLabel.value)),
      }
    : {
        label: accountLabel.value,
        ...accountIcon.value,
        to: accountTo,
        tooltip: isCompactTabs.value,
        onSelect: getAdminLinkSelectHandler(accountTo),
        ...(baseLinks.length ? {} : markEnvironment(accountLabel.value)),
      }

  return [...baseLinks, ...tasks, [accountItem]]
})

const editPanel = useEditPanel()
const editPanelEnabled = editPanel.enabled
</script>

<template>
  <UTheme :props="adminUiProps" :ui="adminUiTheme">
    <div class="admin-ui admin-ui-scope admin-ui-dock fixed inset-x-0 bottom-4 z-60 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center rounded-full p-1 shadow-xl">
      <UTooltip :kbds="['meta', '.']" :text="dockOpen ? 'Hide admin tools' : 'Show admin tools'">
        <UButton
          aria-controls="stir-admin-dock-tools"
          :aria-expanded="dockOpen"
          aria-label="Admin tools"
          class="size-9 justify-center rounded-full"
          color="neutral"
          icon="i-lucide-pencil"
          :ui="{ leadingIcon: 'size-4' }"
          variant="ghost"
          @click="dockOpen = !dockOpen"
        />
      </UTooltip>
      <!-- Grid columns animate from 0 to the menu's width; inert keeps the
           folded menu out of the tab order. -->
      <div
        id="stir-admin-dock-tools"
        :class="['grid transition-[grid-template-columns,opacity] duration-200 ease-out motion-reduce:transition-none', dockOpen ? 'grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0']"
        :inert="!dockOpen"
        @transitionend.self="dockSettled = dockOpen"
      >
        <div :class="['min-w-0', dockOpen && dockSettled ? 'overflow-visible' : 'overflow-hidden']">
          <UNavigationMenu
            aria-label="Drupal administration"
            class="ps-1"
            color="neutral"
            content-orientation="vertical"
            :items="links"
            variant="link"
          />
        </div>
      </div>
    </div>
  </UTheme>
  <!-- One panel for every Full edit tab on the page; off unless the site
       turns on stirTheme.editPanel. -->
  <LazyEditPanel v-if="editPanelEnabled" />
  <!-- Outside the bar's theme, whose navigation styles are for a top bar. -->
  <DrupalAdminMenu
    v-if="hasAdminMenuAccess"
    v-model:open="adminMenuOpen"
    :environment="environmentName"
    :resolve-link="resolveAdminMenuLink"
    :user-key="currentUserId"
  />
</template>
