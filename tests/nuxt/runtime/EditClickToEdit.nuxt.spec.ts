import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { h } from 'vue'
import EditLink from '../../../layers/editorial/app/components/Edit/Link.vue'

async function mountText(clickToEdit: boolean) {
  return mountSuspended(EditLink, {
    props: { controlsPlacement: 'isolated', clickToEdit },
    slots: { default: () => h('p', ['Some text ', h('a', { href: '/about' }, 'a link')]) },
  })
}

describe('click to edit text', () => {
  it('opens the editor from a click on the text, never from a link or a modified click', async () => {
    const wrapper = await mountText(true)

    expect(wrapper.find('.admin-ui-click-edit').exists()).toBe(true)
    await wrapper.find('p').trigger('click')
    expect(wrapper.emitted('quick-edit')).toHaveLength(1)

    await wrapper.find('a').trigger('click')
    await wrapper.find('p').trigger('click', { metaKey: true })
    expect(wrapper.emitted('quick-edit')).toHaveLength(1)
  })

  it('does nothing when the text cannot be edited', async () => {
    const wrapper = await mountText(false)

    await wrapper.find('p').trigger('click')
    expect(wrapper.find('.admin-ui-click-edit').exists()).toBe(false)
    expect(wrapper.emitted('quick-edit')).toBeUndefined()
  })
})
