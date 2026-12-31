import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import type { EditAction } from '../../../layers/theme/app/types/EditControls'
import EditControls from '../../../layers/editorial/app/components/Edit/Controls.vue'

const Block = defineComponent({
  setup() {
    return () => h('section', { id: 'block' }, [
      h('h2', 'Heading'),
      h(EditControls, {
        actions: [{ key: 'full', ariaLabel: 'Edit', icon: 'i-lucide-square-pen', to: '/node/1/edit', tooltip: 'Edit', variant: 'soft', buttonClass: '' } satisfies EditAction],
      }),
    ])
  },
})

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

describe('floating edit controls', () => {
  it('marks the block, then shows its tab and outline on hover', async () => {
    const wrapper = await mountSuspended(Block, {
      attachTo: document.body,
      global: { stubs: { UTooltip: { template: '<slot />' } } },
    })
    const block = document.getElementById('block')!

    expect(block.hasAttribute('data-stir-editable')).toBe(true)
    expect(block.className).toBe('')

    block.querySelector('h2')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    expect(block.querySelector('[data-admin-ui-controls]')?.classList.contains('admin-ui-controls-active')).toBe(true)
    expect(document.body.querySelector('.admin-ui-outline')).not.toBeNull()

    wrapper.unmount()
  })

  it('edits blocks inside a drawer like any other', async () => {
    const Drawer = defineComponent({
      setup: () => () => h('div', { role: 'dialog' }, [h(Block)]),
    })
    const wrapper = await mountSuspended(Drawer, {
      attachTo: document.body,
      global: { stubs: { UTooltip: { template: '<slot />' } } },
    })
    const block = document.getElementById('block')!

    block.querySelector('h2')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    expect(block.querySelector('[data-admin-ui-controls]')?.classList.contains('admin-ui-controls-active')).toBe(true)

    wrapper.unmount()
  })
})
