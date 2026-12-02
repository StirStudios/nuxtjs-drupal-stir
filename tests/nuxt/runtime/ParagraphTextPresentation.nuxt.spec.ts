import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ParagraphText from '../../../layers/theme/app/components/global/Paragraph/Text.vue'

const mount = (props: Record<string, unknown>) => mountSuspended(ParagraphText, {
  props: { id: 'presentation', text: '<p>Body</p>', ...props },
})

const render = async (props: Record<string, unknown>) => {
  const wrapper = await mountSuspended(ParagraphText, {
    props: { id: 'presentation', text: '<p>Body</p>', ...props },
  })
  const html = wrapper.html()

  wrapper.unmount()
  return html
}

describe('ParagraphText presentation choices', () => {
  it.each([
    { choice: { surface: 'muted' }, classes: ['bg-muted'] },
    { choice: { surface: 'inverted', presentationVariant: 'action-group' }, classes: ['bg-inverted', 'text-inverted', 'action-group'] },
  ])('renders $choice with its catalogue classes', async ({ choice, classes }) => {
    const html = await render(choice)

    for (const name of classes) expect(html, name).toMatch(new RegExp(`class="[^"]*\\b${name}\\b`, 'u'))
  })

  it('ignores a payload classes value', async () => {
    expect(await render({ classes: 'showcase-copy', surface: 'unknown' })).not.toContain('showcase-copy')
    expect(await render({ classes: 'showcase-copy' })).toBe(await render({}))
  })

  it('puts the Surface on the box that holds the eyebrow and the Variant on the prose', async () => {
    const wrapper = await mount({ eyebrow: 'Step one', surface: 'muted', presentationVariant: 'action-group' })
    const box = wrapper.find('.paragraph-text')

    expect(box.classes()).toContain('bg-muted')
    expect(box.text()).toContain('Step one')
    expect(box.find('.action-group').exists()).toBe(true)
    expect(box.find('.action-group').classes()).not.toContain('bg-muted')
    wrapper.unmount()
  })

  it('wraps a Surface without an eyebrow so the class still reaches the box', async () => {
    const wrapper = await mount({ surface: 'muted' })

    expect(wrapper.find('.paragraph-text').classes()).toContain('bg-muted')
    wrapper.unmount()
  })
})
