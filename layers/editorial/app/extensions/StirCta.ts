import { createPreservedElement } from './preservedElement'

export const StirCta = createPreservedElement({
  name: 'stirCta',
  tag: 'stir-cta',
  label: (attributes) => {
    const variant = attributes['data-variant']?.trim()

    return variant ? `Call to action: ${variant}` : 'Call to action'
  },
})
