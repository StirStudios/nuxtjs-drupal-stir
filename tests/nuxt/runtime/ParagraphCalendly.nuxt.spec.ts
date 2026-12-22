import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import ParagraphCalendly from '../../../layers/theme/app/components/global/Paragraph/Calendly.vue'

const unregister = vi.fn()
const registerEmbed = vi.fn(() => unregister)

mockNuxtImport('useOptionalScriptConsent', () => () => ({
  allowsNonEssential: computed(() => false),
  registerEmbed,
}))

describe('ParagraphCalendly privacy notice', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('announces the calendar while it is on the page', async () => {
    const wrapper = await mountSuspended(ParagraphCalendly, {
      props: { calendlyUrl: 'https://calendly.com/example/tour' },
    })

    expect(registerEmbed).toHaveBeenCalledOnce()
    expect(unregister).not.toHaveBeenCalled()
    wrapper.unmount()
    expect(unregister).toHaveBeenCalledOnce()
  })

  it('does not announce an invalid address', async () => {
    const wrapper = await mountSuspended(ParagraphCalendly, {
      props: { calendlyUrl: 'https://example.com/tour' },
    })

    expect(registerEmbed).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
