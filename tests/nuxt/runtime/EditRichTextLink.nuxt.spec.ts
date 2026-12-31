import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import EditRichTextLink from '../../../layers/editorial/app/components/Edit/RichTextLink.vue'

const button = (wrapper: { findAll: (selector: 'button') => { text: () => string, trigger: (event: string) => Promise<void> }[] }, label: string) =>
  wrapper.findAll('button').find(item => item.text() === label)!

describe('Edit/RichTextLink', () => {
  it('applies the address, offers removal for an existing link, and refuses a script address', async () => {
    const wrapper = await mountSuspended(EditRichTextLink, { props: { href: 'javascript:alert(1)' } })

    await button(wrapper, 'Apply').trigger('click')
    expect(wrapper.emitted('apply')).toBeUndefined()
    expect(wrapper.get('[role="alert"]').text()).toContain('can’t be used')

    await button(wrapper, 'Remove link').trigger('click')
    expect(wrapper.emitted('remove')).toHaveLength(1)

    const fresh = await mountSuspended(EditRichTextLink, { props: { href: '/about' } })

    await button(fresh, 'Apply').trigger('click')
    expect(fresh.emitted('apply')).toEqual([['/about']])
  })

  it('leaves Escape to an open list, then closes the panel without passing Escape on', async () => {
    const wrapper = await mountSuspended(EditRichTextLink, { props: { href: '' } })
    const input = wrapper.get('input')
    let reachedEditor = 0

    wrapper.element.parentElement?.addEventListener('keydown', () => { reachedEditor += 1 })
    input.element.setAttribute('aria-expanded', 'true')
    await input.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('close')).toBeUndefined()
    // The open list's own Escape handling still gets the key.
    expect(reachedEditor).toBe(1)

    input.element.setAttribute('aria-expanded', 'false')
    await input.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(reachedEditor).toBe(1)
  })

  it('clears the refusal once the address changes', async () => {
    const wrapper = await mountSuspended(EditRichTextLink, { props: { href: 'javascript:x' } })

    await button(wrapper, 'Apply').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    ;(wrapper.vm as unknown as { address: { uri: string, label: string } }).address = { uri: '/about', label: 'About' }
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})
