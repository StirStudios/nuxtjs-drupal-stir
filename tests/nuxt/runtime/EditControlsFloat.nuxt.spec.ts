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

  // The browser draws the tab and outline at the block (CSS anchor
  // positioning): the block's first and last elements are named anchors,
  // and the tab and outline follow them, with no measuring in script.
  const anchorsOf = (element: HTMLElement) => element.style.getPropertyValue('anchor-name').split(',').map(name => name.trim()).filter(Boolean)

  it('anchors the tab and outline to the block, and lets go on unmount', async () => {
    const wrapper = await mountSuspended(Block, {
      attachTo: document.body,
      global: { stubs: { UTooltip: { template: '<slot />' } } },
    })
    const block = document.getElementById('block')!
    const controls = block.querySelector<HTMLElement>('[data-admin-ui-controls]')!
    const [name] = anchorsOf(block)

    expect(name).toMatch(/^--stir-edit-/)
    expect(controls.style.getPropertyValue('position-anchor')).toBe(name)

    block.querySelector('h2')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    const outline = document.body.querySelector<HTMLElement>('.admin-ui-outline')!

    expect(outline.style.getPropertyValue('--stir-edit-first')).toBe(name)
    expect(anchorsOf(block)).toContain(outline.style.getPropertyValue('--stir-edit-last'))
    wrapper.unmount()
    expect(anchorsOf(block)).toEqual([])
  })

  it('puts the tab below a block that asks', async () => {
    const wrapper = await mountSuspended(defineComponent({
      setup: () => () => h('header', { 'id': 'bar', 'data-stir-edit-below': '' }, [
        h('button', 'Menu'),
        h(EditControls, {
          actions: [{ key: 'full', ariaLabel: 'Edit menu', icon: 'i-lucide-square-pen', to: '/menu/edit', tooltip: 'Edit menu', variant: 'soft', buttonClass: '' } satisfies EditAction],
        }),
      ]),
    }), { attachTo: document.body, global: { stubs: { UTooltip: { template: '<slot />' } } } })

    expect(document.querySelector('#bar [data-admin-ui-controls]')!.classList.contains('admin-ui-controls-below')).toBe(true)
    wrapper.unmount()
  })

  // A component with no element of its own: its tab outlines only the
  // elements it renders, never the element it sits in, and adds no wrapper.
  const fullAction = { key: 'full', ariaLabel: 'Edit', icon: 'i-lucide-square-pen', to: '/node/1/edit', tooltip: 'Edit', variant: 'soft', buttonClass: '' } satisfies EditAction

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

    // The outline runs from the first element's top to the last one's bottom.
    const [first] = anchorsOf(document.getElementById('media')!)
    const [last] = anchorsOf(document.getElementById('artist')!)

    document.getElementById('artist')!.dispatchEvent(new Event('pointerover', { bubbles: true }))
    await wait(200)

    const outline = document.body.querySelector<HTMLElement>('.admin-ui-outline')!

    expect(outline.style.getPropertyValue('--stir-edit-first')).toBe(first)
    expect(outline.style.getPropertyValue('--stir-edit-last')).toBe(last)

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
