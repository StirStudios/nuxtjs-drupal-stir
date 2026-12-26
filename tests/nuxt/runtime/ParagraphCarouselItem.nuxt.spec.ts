import { mountSuspended } from '@nuxt/test-utils/runtime'
import { h } from 'vue'
import { describe, expect, it } from 'vitest'
import CarouselItem from '../../../layers/theme/app/components/global/Paragraph/CarouselItem.vue'

const link = { content: 'https://example.com', linkUri: 'https://example.com', linkResolvableUri: 'https://example.com' }
const frame = '[&>.media]:w-full'

describe('ParagraphCarouselItem (Nuxt runtime)', () => {
  it.each([
    ['linked', { link }, 'a', true],
    ['linked with a blank label', { link, label: ' ' }, 'a', true],
    ['unlinked', {}, 'div', true],
    ['linked and labelled', { link, label: 'Partner' }, 'a', false],
    ['unlinked and labelled', { label: 'Partner' }, 'div', false],
  ])('gives an image a width only without a label (%s)', async (_name, props, tag, sized) => {
    const wrapper = await mountSuspended(CarouselItem, {
      props,
      slots: { media: () => h('div', { class: 'media' }) },
    })
    const item = wrapper.get('.media').element.parentElement!

    expect(item.tagName.toLowerCase()).toBe(tag)
    expect(item.classList.contains('flex')).toBe(true)
    expect(item.classList.contains(frame)).toBe(sized)
    wrapper.unmount()
  })
})
