/**
 * The side panel that shows Drupal's edit forms over the page. One panel is
 * shared by every edit tab; `open` returns false when the panel is off, so the
 * caller opens the full page instead. A node's edit form (a page or a card)
 * always opens full Drupal, where every field and tab is.
 */
export function useEditPanel() {
  const url = useState<string | null>('stir-edit-panel-url', () => null)
  const enabled = computed(() => useAppConfig().stirTheme?.editPanel === true)

  function open(link: string): boolean {
    if (!enabled.value || !import.meta.client) return false
    if (/\/node\/\d+\/edit(?:$|[/?#])/.test(link)) return false
    url.value = link

    return true
  }

  return { url, enabled, open, close: () => { url.value = null } }
}

/** The link Drupal serves in its embedded display, for the panel's frame. */
export function editPanelFrameUrl(link: string): string {
  const url = new URL(link, window.location.href)

  url.searchParams.set('stir_embed', '1')
  // Drupal's trusted_redirect would send the save to the site's page, loading
  // the site inside the panel, instead of to its embedded "saved" page.
  url.searchParams.delete('trusted_destination')

  return url.toString()
}
