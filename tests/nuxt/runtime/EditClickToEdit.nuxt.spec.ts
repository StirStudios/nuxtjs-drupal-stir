import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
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

  it('hides the quick-edit button until it has keyboard focus, only where a click edits', async () => {
    const quickButton = async (clickToEdit: boolean) => {
      const wrapper = await mountSuspended(defineComponent({
        render: () => h(UApp, null, {
          default: () => h(EditLink, { controlsPlacement: 'isolated', clickToEdit, showQuickEdit: true }, { default: () => h('p', 'Some text') }),
        }),
      }))

      return wrapper.findAll('button').find(button => button.find('.i-lucide\\:zap').exists())
    }

    expect((await quickButton(true))?.classes()).toEqual(expect.arrayContaining(['sr-only', 'focus-visible:not-sr-only']))
    expect((await quickButton(false))?.classes() ?? []).not.toContain('sr-only')
  })
})
