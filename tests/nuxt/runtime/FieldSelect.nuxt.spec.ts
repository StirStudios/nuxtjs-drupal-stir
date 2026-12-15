import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import FieldSelect from '../../../layers/webform/app/components/Field/Select.vue'

describe('FieldSelect filter buttons', () => {
  it('exposes selection and prevents changes when disabled', async () => {
    const state = { tabs: 'one' }
    const wrapper = await mountSuspended(FieldSelect, {
      props: { fieldName: 'tabs', state, items: { one: 'One', two: 'Two' } },
    })
    const buttons = wrapper.findAll('button')

    expect(buttons[0]!.attributes('aria-pressed')).toBe('true')
    expect(buttons[1]!.attributes('aria-pressed')).toBe('false')
    await buttons[1]!.trigger('click')
    expect(state.tabs).toBe('two')
    await wrapper.setProps({ disabled: true })
    expect(buttons[0]!.attributes('disabled')).toBeDefined()
    await buttons[0]!.trigger('click')
    expect(state.tabs).toBe('two')
    wrapper.unmount()
  })

  it('keeps the buttons in one row that scrolls sideways below lg, and wraps them above', async () => {
    const wrapper = await mountSuspended(FieldSelect, {
      props: { fieldName: 'tabs', state: { tabs: 'one' }, items: { one: 'A long first label', two: 'A long second label', three: 'A long third label' } },
    })
    const row = wrapper.get('button').element.parentElement!

    expect(row.className).toContain('overflow-x-auto')
    expect(row.className).toContain('lg:flex-wrap')
    expect(row.className).not.toMatch(/(^|\s)flex-wrap/)
    for (const button of wrapper.findAll('button')) expect(button.classes()).toEqual(expect.arrayContaining(['shrink-0', 'whitespace-nowrap']))
    wrapper.unmount()
  })
})
