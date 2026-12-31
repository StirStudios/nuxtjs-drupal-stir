import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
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

  it('returns focus after a save to the tab, even one a refresh has replaced', async () => {
    const tab = (key: number) => h(EditLink, { key, id: 7, controlsPlacement: 'isolated', clickToEdit: true, showQuickEdit: true, quickEditLabel: 'Edit heading' }, { default: () => h('p', 'Some text') })
    const version = ref(1)
    const old = ref<{ refocusAfterSave: () => Promise<void> } | null>(null)
    const wrapper = await mountSuspended(defineComponent({
      render: () => h(UApp, null, {
        default: () => version.value === 1 ? h(EditLink, { ref: old, key: 1, id: 7, controlsPlacement: 'isolated', clickToEdit: true, showQuickEdit: true, quickEditLabel: 'Edit heading' }, { default: () => h('p', 'Some text') }) : tab(2),
      }),
    }), { attachTo: document.body })
    const refocus = old.value!.refocusAfterSave

    version.value = 2
    await refocus()

    expect(document.activeElement?.closest('[data-stir-edit="7:Edit heading"]')).toBeTruthy()
    expect(document.activeElement?.querySelector('.i-lucide\\:zap')).toBeTruthy()
    wrapper.unmount()
  })
})
