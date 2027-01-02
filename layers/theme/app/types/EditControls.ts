import type { MediaEditTarget } from './MediaEdit'

export type EditActionKey = 'quick' | 'full' | 'presentation' | 'layout' | 'order' | 'media'

export interface EditAction {
  key: EditActionKey
  tooltip: string
  ariaLabel: string
  icon: string
  variant: 'ghost' | 'soft' | 'outline'
  buttonClass: string
  disabled?: boolean
  to?: string
  navigateInPlace?: boolean
  target?: '_blank'
  rel?: 'noopener noreferrer'
  paragraphId?: number
  fullEditLink?: string
  mediaEdit?: MediaEditTarget
}
