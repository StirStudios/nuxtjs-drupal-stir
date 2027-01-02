import { usePageRefresh } from '#stir/composables/usePageRefresh'
import { editErrorMessage } from '../utils/editErrorMessage'

// One message at a time: Undo belongs to the latest save only, because an
// older one's revision is no longer the current one.
let current: string | number | undefined

/** The short message after a field without a Save button is saved. */
export function useSavedToast() {
  const toast = useToast()
  const router = useRouter()
  const refreshPage = usePageRefresh()
  const path = router.currentRoute.value.path

  /** `undo` puts the old value back; left out, the message offers no Undo. */
  function saved(undo?: () => Promise<unknown>): void {
    clear()
    current = toast.add({
      duration: 8000,
      title: 'Saved',
      color: 'success',
      icon: 'i-lucide-circle-check',
      orientation: 'horizontal',
      actions: undo
        ? [{ label: 'Undo', color: 'neutral', variant: 'outline', onClick: () => { void runUndo(undo) } }]
        : [],
    }).id
  }

  function clear(): void {
    if (current !== undefined) toast.remove(current)
    current = undefined
  }

  function failed(title: string, description: string, duration = 8000): void {
    toast.add({ title, description, duration, color: 'error', icon: 'i-lucide-circle-alert', orientation: 'vertical' })
  }

  async function runUndo(undo: () => Promise<unknown>): Promise<void> {
    try {
      await undo()
    }
    catch (cause) {
      failed('Not undone', editErrorMessage(cause, 'The change could not be undone.'))

      return
    }
    // A new page title can have moved the page since; load its address again.
    if (router.currentRoute.value.path === path) await refreshPage()
    else reloadNuxtApp({ force: true })
  }

  return { saved, failed, clear }
}
