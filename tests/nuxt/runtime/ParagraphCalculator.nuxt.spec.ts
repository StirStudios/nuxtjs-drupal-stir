import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { clearNuxtData } from '#app'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { drupalPageKey } from '../../../layers/theme/app/utils/drupalPage'
import ParagraphCalculator from '../../../layers/theme/app/components/global/Paragraph/Calculator.vue'

const loader = vi.hoisted(() => ({ src: '', options: undefined as Record<string, unknown> | undefined }))

mockNuxtImport('useThirdPartyScript', () => (src: string, options: Record<string, unknown>) => {
  loader.src = src
  loader.options = options

  return { isLoaded: { value: false } }
})

let previewState: unknown = { active: false }

registerEndpoint('/api/workspace-preview', () => previewState)

const configured = 'https://assets.example.com/widgets/loader.js'

describe('ParagraphCalculator (Nuxt runtime)', () => {
  // As a site's nuxt.config.ts sets it.
  beforeAll(() => {
    useRuntimeConfig().public.calculator.loaderUrl = configured
  })
  afterAll(() => {
    useRuntimeConfig().public.calculator.loaderUrl = ''
  })

  it('loads the widget from the site config, not from content', async () => {
    const wrapper = await mountSuspended(ParagraphCalculator, {
      props: { venueId: '42', embedUrl: 'https://editor-typed.example.com/other.js' },
    })
    const widget = wrapper.find('[data-piper-widget]')

    expect(loader.src).toBe(configured)
    expect(widget.attributes('data-piper-venue')).toBe('42')
    // The deprecated content field is never rendered.
    expect(wrapper.html()).not.toContain('editor-typed')
    wrapper.unmount()
  })

  it.each([
    ['an upcoming update', true, true, true],
    ['an unpublished page', false, false, true],
    ['a live page', false, true, false],
    ['a page without a published state', false, undefined, false],
  ])('test mode: %s', async (_, active, published, tested) => {
    previewState = { active, mode: 'preview', label: 'Launch', publishOn: 0, expires: 0 }
    clearNuxtData('stir-workspace-preview')
    const wrapper = await mountSuspended(ParagraphCalculator, {
      props: { venueId: '42' },
      global: { provide: { [drupalPageKey as symbol]: ref({ published }) } },
    })

    expect(wrapper.get('[data-piper-widget]').attributes('data-piper-test')).toBe(tested ? '' : undefined)
    wrapper.unmount()
  })

  it('allows only the configured loader host', async () => {
    const wrapper = await mountSuspended(ParagraphCalculator, { props: { venueId: '42' } })

    expect(loader.options?.allowedOrigins).toEqual(['https://assets.example.com'])
    wrapper.unmount()
  })
})
