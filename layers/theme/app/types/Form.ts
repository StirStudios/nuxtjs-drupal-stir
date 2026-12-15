import type { AlignConfig } from '../utils/gridClasses'

export type InputType =
  | 'text'
  | 'textfield'
  | 'email'
  | 'number'
  | 'tel'
  | 'url'
  | 'search'
  | 'password'
  | 'date'
  | 'stir_availability_date'
  | 'datetime-local'
  | 'month'
  | 'time'
  | 'week'
  | 'color'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'checkboxes'
  | 'range'
  | 'hidden'
  | 'processed_text'
  | 'webform_markup'
  | 'webform_likert'
  | 'address'
  | 'datetime'
  | 'section'
  | 'webform_wizard_page'
  | 'webform_flexbox'
  | 'webform_container'
  | 'file'
  | 'managed_file'
  | 'webform_document_file'
  | 'webform_image_file'
  | 'webform_audio_file'
  | 'webform_video_file'

export interface DrupalFormProps {
  formId: string
  attributes: Record<string, unknown>
  method: string
  content?: string
}

export interface WebformProps {
  id?: number
  uuid?: string
  parentUuid?: string
  region?: string
  webform?: WebformDefinition
  align?: AlignConfig
  width?: string
  spacingTop?: string
  spacingBottom?: string
  editLink?: string
  onClose?: () => void
  // Values for fields Drupal lets the URL fill (#prepopulate), as when the
  // form opens somewhere other than its own page; they win over the URL.
  prefill?: Record<string, string | string[]>
}

export interface WebformDefinition {
  schemaVersion: 1
  webformId: string
  webformTitle: string
  webformConfirmation: string
  webformConfirmationType?: string
  webformRedirect?: string | null
  webformSubmissions?: string | null
  fields: Record<string, WebformFieldProps>
  actions: WebformActionProps[]
}

/**
 * Types for State Conditions (Visible, Disabled, Checked)
 */
export type ConditionEntry = Record<string, { value: string }> | 'or'
export type ConditionType = ConditionEntry[] | Record<string, { value: string }>

export interface States {
  visible?: ConditionType
  disabled?: ConditionType
  checked?: ConditionType
}

/**
 * A Webform #states group with every element name carried as a value.
 *
 * Drupal sends these as `#conditions`, because Custom Elements camel-cases
 * the selector keys of `#states`. Rule names are submission paths, dotted
 * for nested values (`address.city`, `extras.early_bird`).
 */
export interface WebformConditionTrigger {
  trigger: string
  value: unknown
}

export interface WebformConditionRule {
  name: string | null
  selector: string
  triggers: WebformConditionTrigger[]
}

export interface WebformConditionGroup {
  logic: 'and' | 'or' | 'xor'
  rules: Array<WebformConditionRule | WebformConditionGroup>
}

export interface WebformStateCondition extends WebformConditionGroup {
  state: string
}

export interface WebformOptionProperties {
  price?: number
  description?: string
  range?: [number?, number?]
  checkAgainst?: string
  disableWhen?: {
    field?: string
    includes?: string
  }
  linkedTo?: string[]
  exclusiveWith?: string[]
}

export interface WebformFieldProps {
  [key: string]: unknown
  '#type': InputType
  '#title'?: string
  '#value'?: number | string
  '#name': string
  '#description'?: string
  '#placeholder'?: string
  '#autocomplete'?: string
  '#pattern'?: string
  '#maxlength'?: number
  '#counter_type'?: string
  '#counter_maximum'?: number
  '#inputType'?: string
  '#widget'?: string
  '#required'?: boolean
  '#requiredError'?: string
  // A radio or checkbox option may carry a description (Webform's "label -- description").
  '#options'?: Record<string, string | { label: string, description?: string }>
  /** Webform's options display: `side_by_side`, `two_columns`, `three_columns`, ... */
  '#options_display'?: string
  /** Webform's title display; `inline` puts the title beside the field. */
  '#title_display'?: string
  /** @deprecated Use `#options_display: side_by_side`. */
  '#orientation'?: string
  '#optionProperties'?: Record<string, WebformOptionProperties>
  '#text'?: string
  '#markup'?: string
  '#min'?: number
  '#max'?: number
  '#step'?: number
  '#accept'?: string
  '#file_extensions'?: string
  '#upload_validators'?: Record<string, unknown>
  '#defaultValue'?: unknown
  '#prepopulate'?: boolean
  '#multiple'?: boolean
  '#cardinality'?: number
  '#timezone'?: string
  '#dateMin'?: string
  '#dateMax'?: string
  '#availabilityWebform'?: string
  '#disabled'?: boolean
  '#readonly'?: boolean
  '#floatingLabel'?: boolean
  '#modal'?: boolean
  '#relocated'?: boolean
  '#states'?: States
  '#conditions'?: WebformStateCondition[]
  '#questions'?: Record<string, string>
  '#answers'?: Record<string, string>
  '#group'?: string
  '#groupMaxSelected'?: number
  '#perGuest'?: boolean
  '#isTaxable'?: boolean
  '#serviceFeeApplicable'?: boolean
  '#maxSelected'?: number
  '#minSelected'?: number
  floatingLabel?: boolean
  '#composite'?: Record<string, WebformFieldProps>
}

export interface GroupField extends WebformFieldProps {
  children?: Record<string, WebformFieldProps>
}

export interface WebformActionProps {
  [key: string]: unknown
  '#type': string
  '#title'?: string
  '#submitLabel'?: string
}

export type WebformState = Record<
  string,
  | string
  | number
  | boolean
  | string[]
  | File
  | File[]
  | Record<string, unknown>
  | undefined
>

export type WebformFields = Record<string, WebformFieldProps>
