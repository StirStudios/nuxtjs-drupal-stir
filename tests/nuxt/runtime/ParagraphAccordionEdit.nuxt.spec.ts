import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import ParagraphAccordion from '../../../layers/theme/app/components/global/Paragraph/Accordion.vue'

mockNuxtImport('usePageContext', () => () => ({
  isFront: ref(false),
  hasEditorialAccess: ref(true),
  canEditInline: () => true,
}))

registerEndpoint('/api/formatted-text/paragraph/42/field_header', () => ({ ok: true, text: 'h3|Question', revisionId: 1 }))

const headerEdit = { entityType: 'paragraph', entityId: 42, fieldName: 'field_header', editorMode: 'heading' }

const mountAccordion = () => mountSuspended(ParagraphAccordion, {
  attachTo: document.body,
  global: { stubs: { UTooltip: { template: '<slot />' } } },
  slots: {
    items: () => [h('paragraph-accordion-item', {
      header: 'Question',
      headerEdit,
      headerTag: 'h3',
      id: 42,
      text: '<p>Answer</p>',
    })],
  },
})

describe('ParagraphAccordion for editors', () => {
  it('puts the editable title beside the toggle, which the title still names', async () => {
    const wrapper = await mountAccordion()
    const heading = wrapper.get('[role="heading"]')
    const toggle = heading.get('button[aria-expanded]')

    expect(heading.attributes('aria-level')).toBe('3')
    expect(toggle.attributes('aria-label')).toBe('Question')
    expect(toggle.text()).not.toContain('Question')
    expect(heading.get('.admin-ui-click-edit').text()).toContain('Question')
    wrapper.unmount()
  })

  it('edits the title on click without opening the item', async () => {
    const wrapper = await mountAccordion()
    const toggle = () => wrapper.get('[role="heading"] button[aria-expanded]')

    await wrapper.get('.admin-ui-click-edit span').trigger('click')
    await flushPromises()

    expect(toggle().attributes('aria-expanded')).toBe('false')
    // The title gave way to its editor, and the shell no longer edits on click.
    expect(wrapper.find('.admin-ui-click-edit').exists()).toBe(false)
    expect(wrapper.get('[role="heading"] .admin-ui-edit-shell').text()).not.toContain('Question')
    wrapper.unmount()
  })

  it('still opens and closes the item from its toggle button', async () => {
    const wrapper = await mountAccordion()
    const toggle = () => wrapper.get('[role="heading"] button[aria-expanded]')

    await toggle().trigger('click')
    expect(toggle().attributes('aria-expanded')).toBe('true')
    await toggle().trigger('click')
    expect(toggle().attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })
})
