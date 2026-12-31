import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import EditableDate from '../../../layers/theme/app/components/global/EditableDate.vue'
import EditableLink from '../../../layers/theme/app/components/global/EditableLink.vue'

mockNuxtImport('usePageContext', () => () => ({
  isFront: ref(false),
  hasEditorialAccess: ref(true),
  canEditInline: () => true,
}))

const target = { entityType: 'node', entityId: '7', fieldName: 'field_when', editorMode: 'date', recurring: false }

describe('EditableDate', () => {
  it('marks the date in the rendered page, so its tab can be found again after a save', async () => {
    const wrapper = await mountSuspended(EditableDate, {
      attachTo: document.body,
      global: { stubs: { UTooltip: { template: '<slot />' } } },
      props: { editTarget: target },
      slots: { default: '<time>5 November</time>' },
    })

    const host = document.querySelector('[data-field-edit="node/7/field_when"]')

    expect(host).not.toBeNull()
    expect(host!.querySelector('time')?.textContent).toBe('5 November')
    expect(host!.querySelector('[data-admin-ui-controls] button')).not.toBeNull()
    wrapper.unmount()
  })

  it('renders the date alone for visitors', async () => {
    const wrapper = await mountSuspended(EditableDate, {
      props: { editTarget: undefined },
      slots: { default: '<time>5 November</time>' },
    })

    expect(wrapper.html()).toContain('<time>5 November</time>')
    expect(wrapper.html()).not.toContain('data-field-edit')
    expect(wrapper.html()).not.toContain('admin-ui')
  })

  it('frames a link the same way, without click-to-edit so the link still works', async () => {
    const wrapper = await mountSuspended(EditableLink, {
      attachTo: document.body,
      global: { stubs: { UTooltip: { template: '<slot />' } } },
      props: { editTarget: { entityType: 'paragraph', entityId: '12', fieldName: 'field_link', editorMode: 'link' } },
      slots: { default: '<a href="/about">About</a>' },
    })
    const host = document.querySelector('[data-field-edit="paragraph/12/field_link"]')

    expect(host?.querySelector('a')?.textContent).toBe('About')
    expect(host?.querySelector('[data-admin-ui-controls] button')).not.toBeNull()
    host!.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await nextTick()
    expect(document.querySelector('.admin-ui-panel')).toBeNull()
    wrapper.unmount()
  })
})
