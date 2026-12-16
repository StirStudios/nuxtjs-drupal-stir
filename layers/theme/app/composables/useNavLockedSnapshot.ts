import type { Ref } from 'vue'

/**
 * Holds a route-derived value while a navigation is pending, so chrome outside
 * the page (a hero, a header) keeps matching the page still on screen. It
 * takes the new value as the lock ends, in the same frame as the new page:
 * a frame later, the new page would paint under the old value and then jump.
 */
export function useNavLockedSnapshot<T>(source: Ref<T>) {
  const { locked } = useNavLock()
  const snapshot = shallowRef(source.value) as Ref<T>

  watch(
    [locked, source],
    () => {
      if (!locked.value) snapshot.value = source.value
    },
    { flush: 'sync' },
  )

  return computed(() => snapshot.value)
}
