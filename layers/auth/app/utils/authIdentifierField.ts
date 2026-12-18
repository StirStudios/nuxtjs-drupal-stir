import type { AuthFormField } from '@nuxt/ui'
import type { AuthUiIdentifierField } from '../types/auth'

/** The email or username field, worded as Drupal's auth settings say. */
export const createIdentifierField = (field: AuthUiIdentifierField): AuthFormField => ({
  name: 'identifier',
  type: field.mode === 'email' ? 'email' : 'text',
  label: field.label || 'Email or username',
  placeholder: field.placeholder || 'Enter your email or username',
  required: true,
})
