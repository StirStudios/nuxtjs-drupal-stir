import type { DrupalViewQueryNamespaceIdentity } from './drupalViewQueryNamespace'
import type { ComputedRef, InjectionKey } from 'vue'
import type { EditAction } from '../types/EditControls'

/** The look every edit tab button shares. */
export const editActionButtonClass = 'admin-ui-btn-base admin-ui-btn-ghost h-full px-1.5 pointer-coarse:px-2.5'

export const drupalViewQueryNamespaceKey: InjectionKey<ComputedRef<string | undefined>> =
  Symbol('stirDrupalViewQueryNamespace')

export const drupalViewQueryIdentityKey: InjectionKey<ComputedRef<DrupalViewQueryNamespaceIdentity>> =
  Symbol('stirDrupalViewQueryIdentity')

export type DrupalViewRowReveal = {
  getRowMotionProps: (index: number) => Record<string, unknown>
  /** True once the View is on screen: rows added after that show at once. */
  isShown: () => boolean
  register: () => void
}

export const drupalViewRowRevealKey: InjectionKey<DrupalViewRowReveal> =
  Symbol('stirDrupalViewRowReveal')

/**
 * The list paragraph whose items the current user may reorder, so the list's
 * own edit tab, found by its paragraph id, can offer to.
 */
export const drupalViewItemOrderKey: InjectionKey<ComputedRef<number | null>> = Symbol('stirDrupalViewItemOrder')

/** The edit action that opens a View's item order. */
export const createItemOrderAction = (paragraphId: number): EditAction => ({
  key: 'order',
  tooltip: 'Reorder items',
  ariaLabel: 'Reorder the items in this list',
  icon: 'i-lucide-arrow-down-up',
  variant: 'ghost',
  buttonClass: editActionButtonClass,
  paragraphId,
})
