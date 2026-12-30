export type EditActionKey = 'quick' | 'full' | 'presentation' | 'layout' | 'order'

export interface EditAction {
  key: EditActionKey
  tooltip: string
  ariaLabel: string
  icon: string
  variant: 'soft' | 'outline'
  buttonClass: string
  disabled?: boolean
  to?: string
  navigateInPlace?: boolean
  target?: '_blank'
  rel?: 'noopener noreferrer'
  paragraphId?: number
  fullEditLink?: string
}
