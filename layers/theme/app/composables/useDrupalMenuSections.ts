import { drupalMenuSections } from '../utils/navigation'

/**
 * A Drupal menu as Nuxt UI navigation sections, for sidebars. See
 * drupalMenuSections() for how headings, icons and the active link work.
 */
export function useDrupalMenuSections(name: string) {
  const route = useRoute()
  const { useMenu } = useStirDrupalCe()
  const { data } = useMenu(name)

  return computed(() => drupalMenuSections(data.value ?? [], { path: route.path, query: route.query }))
}
