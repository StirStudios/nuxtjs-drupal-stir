/**
 * Whether this component is rendering server HTML or hydrating it, so its
 * render must match the server's markup. The page-wide `nuxtApp.isHydrating`
 * is not enough on its own: a page section can wake after the page has
 * hydrated (DrupalSection), and lazily loaded children start after their
 * parents. When Vue hydrates a component it points the component's vnode at
 * the server element before setup; a component drawn in the browser has none
 * yet. Returns a getter, for checks that run again later; the component's
 * own hydration ends when it mounts.
 */
export function useServerHtml(): () => boolean {
  if (import.meta.server) return () => true

  const nuxtApp = useNuxtApp()
  let hydrating = Boolean(getCurrentInstance()?.vnode.el)

  if (hydrating) {
    onMounted(() => {
      hydrating = false
    })
  }

  return () => nuxtApp.isHydrating || hydrating
}
