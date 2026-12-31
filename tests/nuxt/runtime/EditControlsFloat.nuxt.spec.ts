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
  // A component with no element of its own: its tab outlines only the
  // elements it renders, never the element it sits in, and adds no wrapper.
  const fullAction = { key: 'full', ariaLabel: 'Edit', icon: 'i-lucide-square-pen', to: '/node/1/edit', tooltip: 'Edit', variant: 'soft', buttonClass: '' } satisfies EditAction
  const box = (top: number, height: number) => () => ({ top, bottom: top + height, left: 0, right: 400, width: 400, height, x: 0, y: top, toJSON: () => ({}) })

  it('outlines only the content an edit link wraps, not the page around it', async () => {
    const Link = defineComponent({
      setup: (_, { slots }) => () => [slots.default?.(), h(EditControls, { actions: [fullAction] })],
    })
    const wrapper = await mountSuspended(defineComponent({
      setup: () => () => h('article', { id: 'page' }, [
        h('nav', { id: 'pager' }, 'Previous'),
        h(Link, null, { default: () => [h('div', { id: 'media' }, 'Video'), h('h2', { id: 'artist' }, 'Artist')] }),
      ]),
    }), { attachTo: document.body, global: { stubs: { UTooltip: { template: '<slot />' } } } })
    const page = document.getElementById('page')!

    expect(page.hasAttribute('data-stir-editable')).toBe(false)
    expect(document.getElementById('pager')!.hasAttribute('data-stir-editable')).toBe(false)
    expect(document.getElementById('media')!.hasAttribute('data-stir-editable')).toBe(true)
    expect(document.getElementById('artist')!.hasAttribute('data-stir-editable')).toBe(true)
    expect([...page.children].map(child => child.id).filter(Boolean)).toEqual(['pager', 'media', 'artist'])

    document.getElementById('media')!.getBoundingClientRect = box(100, 300)
    document.getElementById('artist')!.getBoundingClientRect = box(400, 40)
    document.getElementById('artist')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    const outline = document.body.querySelector<HTMLElement>('.admin-ui-outline')!

    expect(Number.parseFloat(outline.style.top)).toBe(96)
    expect(Number.parseFloat(outline.style.height)).toBe(348)

    document.getElementById('pager')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(400)

    expect(page.querySelector('[data-admin-ui-controls]')?.classList.contains('admin-ui-controls-active')).toBe(false)
    wrapper.unmount()
    expect(document.getElementById('media')).toBeNull()
  })

  it('outlines a custom block\'s own elements when its tab wraps nothing, not the region', async () => {
    const CustomBlock = defineComponent({
      setup: () => () => [h(EditControls, { actions: [fullAction] }), h('section', { id: 'cards' }, 'Cards')],
    })
    const wrapper = await mountSuspended(defineComponent({
      setup: () => () => h('main', { id: 'region' }, [h('p', { id: 'intro' }, 'Intro'), h(CustomBlock)]),
    }), { attachTo: document.body, global: { stubs: { UTooltip: { template: '<slot />' } } } })
    const cards = document.getElementById('cards')!

    expect(document.getElementById('region')!.hasAttribute('data-stir-editable')).toBe(false)
    expect(cards.hasAttribute('data-stir-editable')).toBe(true)

    cards.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    expect(document.querySelector('[data-admin-ui-controls]')?.classList.contains('admin-ui-controls-active')).toBe(true)
    wrapper.unmount()
  })
  it('keeps a tab that sits inside an element on that element, beside the component\'s other parts', async () => {
    const Header = defineComponent({
      setup: () => () => [
        h('header', { id: 'site-header' }, [h('nav', 'Menu'), h(EditControls, { actions: [fullAction] })]),
        h('div', { id: 'admin-bar' }, 'Drupal'),
      ],
    })
    const wrapper = await mountSuspended(Header, { attachTo: document.body, global: { stubs: { UTooltip: { template: '<slot />' } } } })
    const header = document.getElementById('site-header')!

    expect(header.hasAttribute('data-stir-editable')).toBe(true)
    expect(document.getElementById('admin-bar')!.hasAttribute('data-stir-editable')).toBe(false)

    header.querySelector('nav')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    expect(header.querySelector('[data-admin-ui-controls]')?.classList.contains('admin-ui-controls-active')).toBe(true)
    wrapper.unmount()
  })
})
