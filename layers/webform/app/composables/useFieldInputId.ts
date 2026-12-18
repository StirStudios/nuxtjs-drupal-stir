import { inputIdInjectionKey } from '@nuxt/ui/composables/useFormField'

/** The id Nuxt UI's form field gives its control, so the label points at it. */
export function useFieldInputId(fallback: string = useId()): ComputedRef<string> {
  const injectedId = inject(inputIdInjectionKey, undefined)

  return computed(() => injectedId?.value ?? fallback)
}
