import { pageRefreshKey, type PageRefresh } from '#stir/utils/pageRefresh'
import { focusWhenReady } from '../utils/editActionFocus'

/**
 * What a field panel does after Drupal saves: Drupal returns no rendered
 * output, so the page data is fetched again, and focus goes back to the
 * field's tab, which the refresh rendered anew (see EditableField).
 */
export function useFieldSave(fieldId: MaybeRefOrGetter<string>) {
  const refreshPage = inject<PageRefresh | null>(pageRefreshKey, null)

  return async function afterSave(done: () => void): Promise<void> {
    await (refreshPage ? refreshPage() : refreshNuxtData())
    done()
    await focusWhenReady(`[data-field-edit="${CSS.escape(toValue(fieldId))}"] [data-admin-ui-controls] button`)
  }
}
