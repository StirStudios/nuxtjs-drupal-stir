import type { ComputedRef, InjectionKey } from 'vue'
import type { AuthCardConfig, AuthPageKey } from '../types/theme'

export type AuthLayout = 'card' | 'page-split' | 'card-split' | 'studio'
export type AuthImagePosition = 'left' | 'right'

export const defaultAuthImagePosition: AuthImagePosition = 'left'

export type AuthLayoutContext = {
  layout: AuthLayout
  imagePosition: AuthImagePosition
  image: string
  showIcon: boolean
  card: AuthCardConfig
}

export const resolveAuthLayout = (value: unknown): AuthLayout | undefined => {
  switch (value) {
    case 'card':
    case 'page-split':
    case 'card-split':
    case 'studio':
      return value
    default:
      return undefined
  }
}

/**
 * The layout of a page whose site sets none. Account pages carry the studio's
 * branding; a site's own photo or header, and the visitors' password gate,
 * keep the card.
 */
export const defaultAuthLayout = (page: {
  pageKey: AuthPageKey | null
  hasBackgroundImage: boolean
  hasChrome: boolean
}): AuthLayout =>
  page.pageKey === 'protectedPage' || page.hasBackgroundImage || page.hasChrome
    ? 'card'
    : 'studio'

export const resolveAuthImagePosition = (value: unknown): AuthImagePosition | undefined => {
  switch (value) {
    case 'left':
    case 'right':
      return value
    default:
      return undefined
  }
}

export const authLayoutContextKey: InjectionKey<ComputedRef<AuthLayoutContext>> =
  Symbol('authLayoutContext')
