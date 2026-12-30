import type { DrupalViewQueryNamespaceIdentity } from './drupalViewQueryNamespace'
import type { ComputedRef, InjectionKey } from 'vue'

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
 * The View paragraph whose items the current user may reorder, so the edit
 * tab of each card inside it can offer to.
 */
export const drupalViewItemOrderKey: InjectionKey<ComputedRef<number | null>> = Symbol('stirDrupalViewItemOrder')
