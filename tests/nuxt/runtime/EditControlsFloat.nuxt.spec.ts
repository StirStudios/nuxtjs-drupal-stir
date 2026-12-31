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

  it('puts the tab below a block that asks, when there is no room above', async () => {
    const wrapper = await mountSuspended(defineComponent({
      setup: () => () => h('header', { 'id': 'bar', 'data-stir-edit-below': '' }, [
        h('button', 'Menu'),
        h(EditControls, {
          actions: [{ key: 'full', ariaLabel: 'Edit menu', icon: 'i-lucide-square-pen', to: '/menu/edit', tooltip: 'Edit menu', variant: 'soft', buttonClass: '' } satisfies EditAction],
        }),
      ]),
    }), { attachTo: document.body, global: { stubs: { UTooltip: { template: '<slot />' } } } })
    const bar = document.getElementById('bar')!

    bar.getBoundingClientRect = () => ({ top: 0, bottom: 80, left: 0, right: 375, width: 375, height: 80, x: 0, y: 0, toJSON: () => ({}) })
    bar.querySelector('button')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    const controls = bar.querySelector<HTMLElement>('[data-admin-ui-controls]')!

    expect(Number.parseFloat(controls.style.top)).toBeGreaterThanOrEqual(80)
    wrapper.unmount()
  })

  it('keeps a block\'s tab below the site header, so reaching it never crosses the header', async () => {
    document.documentElement.style.setProperty('--ui-header-height', '104px')
    const wrapper = await mountSuspended(Block, {
      attachTo: document.body,
      global: { stubs: { UTooltip: { template: '<slot />' } } },
    })
    const block = document.getElementById('block')!

    block.getBoundingClientRect = () => ({ top: 0, bottom: 600, left: 0, right: 2000, width: 2000, height: 600, x: 0, y: 0, toJSON: () => ({}) })
    block.querySelector('h2')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    const controls = block.querySelector<HTMLElement>('[data-admin-ui-controls]')!

    expect(Number.parseFloat(controls.style.top)).toBeGreaterThanOrEqual(104)
    document.documentElement.style.removeProperty('--ui-header-height')
    wrapper.unmount()
  })

  it('places the tab and outline inside a transformed modal, where fixed is measured from the modal', async () => {
    const Modal = defineComponent({
      setup: () => () => h('div', { id: 'modal', style: { transform: 'translateY(0)' } }, [h(Block)]),
    })
    const wrapper = await mountSuspended(Modal, {
      attachTo: document.body,
      global: { stubs: { UTooltip: { template: '<slot />' } } },
    })
    const modal = document.getElementById('modal')!
    const block = document.getElementById('block')!

    modal.getBoundingClientRect = () => ({ top: 200, bottom: 700, left: 300, right: 800, width: 500, height: 500, x: 300, y: 200, toJSON: () => ({}) })
    block.getBoundingClientRect = () => ({ top: 250, bottom: 400, left: 320, right: 780, width: 460, height: 150, x: 320, y: 250, toJSON: () => ({}) })
    block.querySelector('h2')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    const outline = document.body.querySelector<HTMLElement>('.admin-ui-outline')!
    const controls = block.querySelector<HTMLElement>('[data-admin-ui-controls]')!

    expect(outline.style.left).toBe('16px')
    expect(outline.style.top).toBe('46px')
    expect(Number.parseFloat(controls.style.left)).toBeLessThanOrEqual(500)
    expect(Number.parseFloat(controls.style.top)).toBeGreaterThanOrEqual(0)
    wrapper.unmount()
  })
})
