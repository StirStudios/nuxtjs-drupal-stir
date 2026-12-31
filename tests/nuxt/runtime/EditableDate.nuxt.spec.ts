import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import EditableDate from '../../../layers/theme/app/components/global/EditableDate.vue'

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
})
