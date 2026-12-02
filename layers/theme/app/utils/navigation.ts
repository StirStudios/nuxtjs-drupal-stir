import type { ButtonProps, NavigationMenuItem } from '@nuxt/ui'

export type DrupalMenuItemLink = {
  external?: boolean
  absolute?: string
  alias?: string
  relative?: string
  url?: string
  uri?: string
  options?: {
    fragment?: string
    /** Stir Tools menu link icon, e.g. i-lucide-sparkles. */
    icon?: string
    query?: Record<string, string> | []
  }
}

export type DrupalMenuTreeItem = DrupalMenuItemLink & {
  title?: string
  description?: string
  children?: DrupalMenuTreeItem[]
  below?: DrupalMenuTreeItem[]
  items?: DrupalMenuTreeItem[]
  options?: DrupalMenuItemLink['options'] & {
    attributes?: {
      target?: string
    }
  }
}

function sanitizeMenuPath(value: string): string {
  return value.replace(/^internal:/, '').replace(/^base:/, '').trim()
}

function withFragment(path: string, fragment?: string): string {
  const cleanFragment = fragment?.replace(/^#+/, '').trim()

  if (!cleanFragment || path.includes('#')) return path

  return `${path}#${cleanFragment}`
}

export function normalizeInternalMenuPath(value?: string, fragment?: string): string {
  const cleanValue = sanitizeMenuPath(value ?? '')

  if (/^https?:\/\//.test(cleanValue)) {
    const parsed = new URL(cleanValue)
    const path = `${parsed.pathname}${parsed.search}`

    return withFragment(path, parsed.hash.replace(/^#/, '') || fragment)
  }

  const [rawPath = '', embeddedFragment] = cleanValue.split('#', 2)
  const path = !rawPath || rawPath === '<front>'
    ? '/'
    : rawPath.startsWith('/') ? rawPath : `/${rawPath}`

  return withFragment(path, embeddedFragment || fragment)
}

export function menuItemTo(item: DrupalMenuItemLink): string {
  const value = String(
    item.relative || item.alias || item.uri || item.url || item.absolute || '',
  )

  if (item.external) return withFragment(value, item.options?.fragment)

  if (value.startsWith('mailto:') || value.startsWith('tel:')) {
    return withFragment(value, item.options?.fragment)
  }

  return normalizeInternalMenuPath(withQuery(value, item.options?.query), item.options?.fragment)
}

// Drupal keeps a menu link's query in its options, not its path.
function withQuery(path: string, query?: Record<string, string> | []): string {
  const params = new URLSearchParams(Array.isArray(query) ? [] : Object.entries(query ?? {}))

  if (!params.size || path.includes('?')) return path

  const [base = '', fragment] = path.split('#', 2)

  return `${base}?${params}${fragment ? `#${fragment}` : ''}`
}

function menuChildren(item: DrupalMenuTreeItem): DrupalMenuTreeItem[] {
  if (Array.isArray(item.children)) return item.children
  if (Array.isArray(item.below)) return item.below
  if (Array.isArray(item.items)) return item.items

  return []
}

export function mapDrupalMenuItem(item: DrupalMenuTreeItem): NavigationMenuItem {
  const children = menuChildren(item).map(mapDrupalMenuItem)
  const to = menuItemTo(item)
  const hasChildren = children.length > 0
  const hasHash = typeof to === 'string' && to.includes('#')
  const description = item.description?.trim() || undefined

  return {
    label: item.title ?? '',
    description,
    to: hasChildren ? undefined : to,
    exact: !hasChildren,
    exactHash: !hasChildren && hasHash,
    target: !hasChildren && item.external
      ? item.options?.attributes?.target || '_blank'
      : undefined,
    children: hasChildren ? children : undefined,
  }
}

export function splitMenuAtMarker(
  items: NavigationMenuItem[],
  marker?: string,
): { before: NavigationMenuItem[], after: NavigationMenuItem[], markerIndex: number } {
  const markerIndex = marker
    ? items.findIndex(item => item.label === marker)
    : -1

  return {
    before: markerIndex > -1 ? items.slice(0, markerIndex) : items,
    after: markerIndex > -1 ? items.slice(markerIndex + 1) : [],
    markerIndex,
  }
}

export type HeaderActionRule = {
  match?: string | number
  as?: 'button' | 'navigation' | string
  mobile?: 'menu' | 'button' | 'hidden' | string
  color?: string
  variant?: string
  size?: string
  class?: string
  icon?: string
}

export type HeaderActionItem = {
  item: NavigationMenuItem
  as: 'button' | 'navigation'
  mobile: 'menu' | 'button' | 'hidden'
  button: Pick<ButtonProps, 'color' | 'variant' | 'size' | 'icon'> & { class?: string }
}

// Moves top-level menu items matched by label or position (negative counts
// from the end) into the header actions region, in rule order.
export function extractHeaderActions(
  items: NavigationMenuItem[],
  rules: unknown,
): { items: NavigationMenuItem[], actions: HeaderActionItem[] } {
  const taken = new Set<NavigationMenuItem>()
  const actions: HeaderActionItem[] = []

  for (const rule of Array.isArray(rules) ? rules as HeaderActionRule[] : []) {
    const index = typeof rule?.match === 'number'
      ? (rule.match < 0 ? items.length + rule.match : rule.match)
      : items.findIndex(item => typeof rule?.match === 'string' && item.label === rule.match)
    const item = Number.isInteger(index) ? items[index] : undefined

    if (!item || taken.has(item)) continue

    taken.add(item)
    actions.push({
      item,
      as: rule.as === 'button' ? 'button' : 'navigation',
      mobile: rule.mobile === 'button' || rule.mobile === 'hidden' ? rule.mobile : 'menu',
      button: {
        color: rule.color as ButtonProps['color'],
        variant: rule.variant as ButtonProps['variant'],
        size: rule.size as ButtonProps['size'],
        class: rule.class,
        icon: rule.icon,
      },
    })
  }

  return {
    items: taken.size ? items.filter(item => !taken.has(item)) : items,
    actions,
  }
}

export type DrupalMenuSectionsOptions = {
  path: string
  query?: Record<string, unknown>
}

function isMenuHeading(item: DrupalMenuTreeItem): boolean {
  const uri = String(item.uri ?? '')

  return uri === 'route:<nolink>' || uri === 'route:<none>' || (!uri && !item.relative && !item.alias)
}

// A link is active on its own path and below it, and on the singular form of
// a listing path (/articles also covers /article/...). A link with a query
// needs that query to match.
function menuLinkMatches(to: string, { path, query = {} }: DrupalMenuSectionsOptions): number {
  const [base = '', search = ''] = to.split('#', 1)[0]!.split('?', 2)
  const params = new URLSearchParams(search)
  const prefixes = [base, base.replace(/s$/, ''), base.replace(/es$/, '')].filter(prefix => prefix && prefix !== '/')
  const onPath = path === base || prefixes.some(prefix => path.startsWith(`${prefix}/`))

  if (!onPath) return -1
  for (const [key, value] of params) {
    if (String(query[key] ?? '') !== value) return -1
  }

  return [...params.keys()].length
}

/**
 * Turns a Drupal menu into Nuxt UI navigation sections.
 *
 * Top-level items without a link (<nolink>) are section headings, with their
 * children as the section's links; top-level links before the first heading
 * form the first section. A link's icon comes from its options (Stir Tools'
 * menu link Icon). Only the best match for the current route is active.
 */
export function drupalMenuSections(
  tree: DrupalMenuTreeItem[],
  route: DrupalMenuSectionsOptions,
): NavigationMenuItem[][] {
  const sections: NavigationMenuItem[][] = []
  const links: { item: NavigationMenuItem, score: number }[] = []
  const toLink = (entry: DrupalMenuTreeItem): NavigationMenuItem => {
    const to = menuItemTo(entry)
    const item: NavigationMenuItem = {
      label: entry.title ?? '',
      icon: entry.options?.icon,
      to,
      target: entry.external ? entry.options?.attributes?.target || '_blank' : undefined,
    }

    links.push({ item, score: menuLinkMatches(to, route) })
    return item
  }

  for (const entry of tree) {
    if (isMenuHeading(entry)) {
      sections.push([
        { label: entry.title ?? '', type: 'label' },
        ...menuChildren(entry).map(toLink),
      ])
    }
    else if (sections.length === 0 || sections.at(-1)![0]?.type === 'label') {
      sections.push([toLink(entry)])
    }
    else {
      sections.at(-1)!.push(toLink(entry))
    }
  }

  const best = Math.max(-1, ...links.map(link => link.score))

  for (const link of links) {
    link.item.active = best > -1 && link.score === best
  }

  return sections
}
