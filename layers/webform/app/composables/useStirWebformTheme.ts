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
    /** Outline border with a gap for the raised label; empty for material. */
    notchClass: string[]
    /** The notch for controls whose label always rests on the border. */
    staticNotchClass: string[]
    /** Invisible copy of the label that sizes the gap. */
    legendClass: string
    staticFloatingClass: string[]
    requiredClass: string
  }
}

const defaultLabelBase = [
  'text-default pointer-events-none absolute z-10 text-sm font-medium transition-all duration-150 ease-out',
  'peer-placeholder-shown:text-dimmed peer-placeholder-shown:text-base peer-placeholder-shown:font-normal',
  'peer-focus:text-primary peer-focus:text-sm peer-focus:font-medium',
  'peer-aria-invalid:text-error',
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
      : `top-0 start-2.5 -translate-y-1/2 px-1.5 ${restingTop} peer-placeholder-shown:start-4 peer-placeholder-shown:px-0 peer-focus:top-0 peer-focus:start-2.5 peer-focus:px-1.5`,
    ...defaultLabelBase,
    ...resolvedLabelBase,
  ].filter(Boolean)

  const floating = webform.labels?.floating ?? forms.floatingLabels
  // Floating labels need less room between fields: 20px for material, whose
  // label sits inside the field; 24px for outline, whose raised label takes
  // half its height above the border. A site's own `spacing` or `fieldGroup`
  // still wins.
  const gap = !floating
    ? { spacing: 'space-y-8', row: 'gap-y-8' }
    : isMaterial
      ? { spacing: 'space-y-5', row: 'gap-y-5' }
      : { spacing: 'space-y-6', row: 'gap-y-6' }

  return {
    ...webform,
    spacing: webform.spacing ?? gap.spacing,
    fieldGroup: webform.fieldGroup ?? `mb-14 ${gap.spacing}`,
    rowGap: gap.row,
    fieldVariant,
    compactControlClass: [
      'min-h-12.5',
      isMaterial ? 'px-0!' : 'px-4!',
      // The notched border in FieldFloatingLabel replaces Nuxt UI's ring.
      !isMaterial && 'ring-0!',
    ].filter(Boolean) as string[],
    floatingControlClass: [
      'peer',
      isMaterial ? 'px-0!' : 'px-4!',
      'pt-4!',
      'pb-2.5!',
      // The notched border in FieldFloatingLabel replaces Nuxt UI's ring.
      !isMaterial && 'ring-0!',
    ].filter(Boolean) as string[],
    labels: {
      floating,
      ...webform.labels,
      floatingClass: floatingClass('peer-placeholder-shown:top-1/2'),
      textareaFloatingClass: floatingClass('peer-placeholder-shown:top-7'),
      notchClass: isMaterial
        ? []
        : [
            'pointer-events-none absolute inset-x-0 -top-[5px] bottom-0 m-0 min-w-0 rounded-md border border-accented px-[9px] text-start transition-colors',
            'peer-focus:border-primary peer-aria-invalid:border-error',
            'peer-placeholder-shown:[&>legend]:max-w-0 peer-placeholder-shown:[&>legend]:px-0 peer-focus:[&>legend]:max-w-full peer-focus:[&>legend]:px-1.5',
          ],
      staticNotchClass: isMaterial
        ? []
        : [
            'pointer-events-none absolute inset-x-0 -top-[5px] bottom-0 m-0 min-w-0 rounded-md border border-accented px-[9px] text-start transition-colors',
            'group-focus-within:border-primary group-has-[[aria-invalid=true]]:border-error',
          ],
      legendClass: 'invisible block h-2.5 max-w-full overflow-hidden whitespace-nowrap p-0 px-1.5 text-sm font-medium leading-none transition-[max-width,padding] duration-150 ease-out',
      staticFloatingClass: [
        isMaterial
          ? '-top-[11px] start-0'
          : 'top-0 start-2.5 -translate-y-1/2 px-1.5 group-focus-within:text-primary group-has-[[aria-invalid=true]]:text-error',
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
