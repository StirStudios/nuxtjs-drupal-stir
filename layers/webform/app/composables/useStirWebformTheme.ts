import formFieldTheme from '#build/ui/form-field'

export type CardRadioTheme = {
  /** `hidden` drops the radio dot, so the whole card is the choice. */
  indicator?: 'start' | 'end' | 'hidden'
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  /** Classes added to Nuxt UI RadioGroup slots. */
  ui?: Partial<Record<'fieldset' | 'item' | 'base' | 'label' | 'description' | 'wrapper', string>>
}

type StirWebformTheme = {
  showToasts?: boolean
  scrollToTopOnSuccess?: boolean
  scrollToTopOnReset?: boolean
  scrollToTopDelayMs?: number
  scrollToTopFallbackDelayMs?: number
  spacing?: string
  formClass?: string
  labels?: {
    floating?: boolean
    base?: string | string[]
  }
  fieldGroupHeader?: string
  /** Notice above a one-question wizard page that moves on when answered; empty turns that off. */
  autoAdvanceNotice?: string
  wizardPageTitle?: string
  /** Radios whose options have descriptions, shown as cards. */
  cardRadio?: CardRadioTheme
  fieldGroup?: string
  fieldInput?: string
  fieldText?: string
  response?: string
  description?: string
  help?: string
  submitAlign?: string
  submitComponent?: string
  /** Global component names keyed by Webform element name (`#name`), for site-specific fields. */
  fieldComponents?: Record<string, string>
  buttonClass?: string
  submitButtonSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  fieldVariant?: 'outline' | 'soft' | 'subtle' | 'ghost' | 'none' | 'material'
}

type ResolvedStirWebformTheme = StirWebformTheme & {
  spacing: string
  fieldGroup: string
  /** Vertical gap between flexbox rows, matching `spacing`. */
  rowGap: string
  compactControlClass: string[]
  floatingControlClass: string[]
  labels: NonNullable<StirWebformTheme['labels']> & {
    floatingClass: string[]
    /** Text areas rest the label on their first line, not their middle. */
    textareaFloatingClass: string[]
    staticFloatingClass: string[]
    requiredClass: string
  }
}

const defaultLabelBase = [
  'text-default pointer-events-none absolute z-10 text-sm font-medium transition-all duration-150 ease-out',
  'peer-placeholder-shown:text-dimmed peer-placeholder-shown:text-base peer-placeholder-shown:font-normal',
  'peer-focus:text-primary peer-focus:text-sm peer-focus:font-medium',
]

type FormFieldRequiredOverride = {
  formField?: { variants?: { required?: { true?: { label?: string } } } }
}

export function useStirWebformTheme(): ResolvedStirWebformTheme {
  const appConfig = useAppConfig()
  const stirTheme = appConfig.stirTheme as { webform?: StirWebformTheme }
  const forms = useStirFormTheme()
  const webform = stirTheme.webform ?? {}
  const fieldVariant = webform.fieldVariant ?? forms.variant
  const isMaterial = fieldVariant === 'material'
  const labelBase = webform.labels?.base
  const resolvedLabelBase = Array.isArray(labelBase)
    ? labelBase
    : [labelBase ?? '']

  // `restingTop` places an empty outline field's label; material labels rest
  // on the first line whatever the control.
  const floatingClass = (restingTop: string) => [
    isMaterial
      ? '-top-2 start-0 peer-placeholder-shown:top-3 peer-focus:-top-2'
      : `top-0 start-2.5 -translate-y-1/2 rounded-sm bg-default px-1.5 ${restingTop} peer-placeholder-shown:start-4 peer-placeholder-shown:bg-transparent peer-placeholder-shown:px-0 peer-focus:top-0 peer-focus:start-2.5 peer-focus:bg-default peer-focus:px-1.5`,
    ...defaultLabelBase,
    ...resolvedLabelBase,
  ].filter(Boolean)

  const floating = webform.labels?.floating ?? forms.floatingLabels
  // Floating labels sit inside their fields, so fields need less room between
  // them. A site's own `spacing` or `fieldGroup` still wins.

  return {
    ...webform,
    spacing: webform.spacing ?? (floating ? 'space-y-5' : 'space-y-8'),
    fieldGroup: webform.fieldGroup ?? (floating ? 'mb-14 space-y-5' : 'mb-14 space-y-8'),
    rowGap: floating ? 'gap-y-5' : 'gap-y-8',
    fieldVariant,
    compactControlClass: [
      'min-h-12.5',
      isMaterial ? 'px-0!' : 'px-4!',
    ],
    floatingControlClass: [
      'peer',
      isMaterial ? 'px-0!' : 'px-4!',
      'pt-4!',
      'pb-2.5!',
    ],
    labels: {
      floating,
      ...webform.labels,
      floatingClass: floatingClass('peer-placeholder-shown:top-1/2'),
      textareaFloatingClass: floatingClass('peer-placeholder-shown:top-7'),
      staticFloatingClass: [
        isMaterial
          ? '-top-[11px] start-0'
          : 'top-0 start-2.5 -translate-y-1/2 rounded-sm bg-default px-1.5',
        ...defaultLabelBase,
        ...resolvedLabelBase,
      ].filter(Boolean),
      // Floating labels replace UFormField's label, so they take its required
      // marker from the Nuxt UI theme, honouring a project override.
      requiredClass:
        (appConfig.ui as FormFieldRequiredOverride | undefined)?.formField?.variants?.required?.true?.label
        ?? formFieldTheme.variants.required.true.label,
    },
  }
}
