import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { computed, defineComponent, nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import EditLink from '../../../layers/editorial/app/components/Edit/Link.vue'
import EditItemOrder from '../../../layers/editorial/app/components/Edit/ItemOrder.vue'
import { useItemOrder } from '../../../layers/theme/app/composables/useItemOrder'

const editControlsStub = defineComponent({
  props: { actions: { type: Array, default: () => [] } },
  setup(props) {
    const keys = computed(() => props.actions
      .map(action => `${(action as { key: string }).key}:${(action as { paragraphId?: number }).paragraphId ?? ''}`)
      .join(','))

    return { keys }
  },
  template: '<div data-admin-ui-controls :data-actions="keys" />',
})

describe('View item order', () => {
  it('shows the items as tiles: a picture captioned with its name, or the name alone', async () => {
    registerEndpoint('/api/paragraph/14/item-order', {
      method: 'GET',
      handler: () => ({
        ok: true, paragraphId: 14, revisionId: 1, orderable: true, newItems: 'last', customized: false,
        items: [{ id: 1, label: 'Ada', image: '/ada.jpg' }, { id: 2, label: 'Grace' }],
      }),
    })
    const wrapper = await mountSuspended(EditItemOrder, {
      global: { stubs: { UTooltip: { template: '<div><slot /></div>' }, UModal: { template: '<div><slot name="body" /></div>' } } },
      props: {
        action: { key: 'order', tooltip: 'Reorder items', ariaLabel: 'Reorder', icon: 'i-lucide-arrow-down-up', variant: 'soft', buttonClass: '', paragraphId: 14 },
      },
    })

    await (wrapper.vm as unknown as { load: () => Promise<void> }).load()
    await nextTick()
    const tiles = wrapper.findAll('ol > li')

    expect(tiles).toHaveLength(2)
    expect(tiles[0]!.find('img').attributes('src')).toBe('/ada.jpg')
    expect(tiles[0]!.text()).toContain('Ada')
    expect(tiles[1]!.find('img').exists()).toBe(false)
    expect(tiles[1]!.text()).toContain('Grace')
    // Nothing happens on a click, so a tile is no button of its own.
    expect(tiles[1]!.find('button[type="button"]:not([aria-label])').exists()).toBe(false)
    wrapper.unmount()
  })

  it('offers Reorder on a card\'s tab in an orderable list, not on a block inside the card', async () => {
    const OrderableList = defineComponent({
      components: { EditLink },
      setup: () => useItemOrder(true, 12),
      template: '<section><EditLink link="https://cms.example/node/4/edit"><article>Card<EditLink :id="9" link="https://cms.example/paragraph/9/edit"><p>Block</p></EditLink></article></EditLink></section>',
    })
    const wrapper = await mountSuspended(OrderableList, {
      global: { stubs: { EditControls: editControlsStub, LazyEditControls: editControlsStub } },
    })
    const tabs = wrapper.findAll('[data-admin-ui-controls]').map(tab => tab.attributes('data-actions'))

    expect(tabs).toContain('full:,order:12')
    expect(tabs).toContain('full:')
  })

  it('loads the list and posts every id with the revision it read', async () => {
    const posted: unknown[] = []
    const contract = {
      ok: true,
      paragraphId: 12,
      revisionId: 30,
      orderable: true,
      newItems: 'last',
      customized: false,
      items: [{ id: 1, label: 'Ada' }, { id: 2, label: 'Grace' }],
    }

    registerEndpoint('/api/paragraph/12/item-order', {
      method: 'GET',
      handler: () => contract,
    })
    registerEndpoint('/api/paragraph/12/item-order', {
      method: 'POST',
      handler: async (event) => {
        const { readBody } = await import('h3')

        posted.push(await readBody(event))
        return { ...contract, customized: true }
      },
    })

    const wrapper = await mountSuspended(EditItemOrder, {
      global: {
        stubs: {
          UTooltip: { template: '<div><slot /></div>' },
          UModal: true,
        },
      },
      props: {
        action: {
          key: 'order',
          tooltip: 'Reorder items',
          ariaLabel: 'Reorder the items in this list',
          icon: 'i-lucide-arrow-down-up',
          variant: 'soft',
          buttonClass: '',
          paragraphId: 12,
        },
      },
    })
    const vm = wrapper.vm as unknown as {
      handleOpen: (value: boolean) => void
      load: () => Promise<void>
      move: (index: number, direction: -1 | 1) => void
      save: (ids: number[]) => Promise<void>
      items: { id: number }[]
      dirty: boolean
    }

    await vm.load()
    expect(vm.dirty).toBe(false)
    vm.move(1, -1)
    expect(vm.items.map(item => item.id)).toEqual([2, 1])
    expect(vm.dirty).toBe(true)
    await vm.save(vm.items.map(item => item.id))

    expect(posted).toEqual([{ ids: [2, 1], revisionId: 30, newItems: 'last' }])
  })
})

describe('Paragraph item order', () => {
  it('gives a paragraph Drupal marks orderable its own Reorder action', async () => {
    const { default: Timeline } = await import('../../../layers/theme/app/components/global/Paragraph/Timeline.vue')
    const wrapper = await mountSuspended(Timeline, {
      global: { stubs: { EditControls: editControlsStub, LazyEditControls: editControlsStub } },
      props: { id: 373, itemOrder: true, editLink: 'https://cms.example/paragraph/373/edit' },
    })

    expect(wrapper.get('[data-admin-ui-controls]').attributes('data-actions')).toContain('order:373')
  })

  it('offers Reorder on each item\'s tab inside the list', async () => {
    const OrderableList = defineComponent({
      components: { EditLink },
      setup: () => useItemOrder(true, 373),
      template: '<section><EditLink :id="374" link="https://cms.example/paragraph/374/edit"><article>Item</article></EditLink></section>',
    })
    const wrapper = await mountSuspended(OrderableList, {
      global: { stubs: { EditControls: editControlsStub, LazyEditControls: editControlsStub } },
    })

    expect(wrapper.get('[data-admin-ui-controls]').attributes('data-actions')).toContain('order:373')
  })

  it('posts no new-item choice for child items', async () => {
    const posted: unknown[] = []
    const contract = {
      ok: true,
      paragraphId: 373,
      revisionId: 5,
      orderable: true,
      newItems: null,
      customized: false,
      items: [{ id: 1, label: '2019' }, { id: 2, label: '2020' }],
    }

    registerEndpoint('/api/paragraph/373/item-order', { method: 'GET', handler: () => contract })
    registerEndpoint('/api/paragraph/373/item-order', {
      method: 'POST',
      handler: async (event) => {
        const { readBody } = await import('h3')

        posted.push(await readBody(event))
        return contract
      },
    })

    const wrapper = await mountSuspended(EditItemOrder, {
      global: { stubs: { UTooltip: { template: '<div><slot /></div>' }, UModal: true } },
      props: {
        action: { key: 'order', tooltip: 'Reorder items', ariaLabel: 'Reorder', icon: 'i-lucide-arrow-down-up', variant: 'soft', buttonClass: '', paragraphId: 373 },
      },
    })
    const vm = wrapper.vm as unknown as { load: () => Promise<void>, move: (i: number, d: -1 | 1) => void, save: (ids: number[]) => Promise<void>, items: { id: number }[] }

    await vm.load()
    vm.move(1, -1)
    await vm.save(vm.items.map(item => item.id))

    expect(posted).toEqual([{ ids: [2, 1], revisionId: 5 }])
  })
})

describe('Sortable item focus', () => {
  it('keeps focus on a move button after the row moves, switching at the end', async () => {
    const { default: EditSortableItem } = await import('../../../layers/editorial/app/components/Edit/SortableItem.vue')
    const List = defineComponent({
      components: { EditSortableItem },
      data: () => ({ items: ['Ada', 'Grace'] }),
      methods: {
        move(index: number, direction: -1 | 1) {
          const items = [...this.items]

          items.splice(index + direction, 0, items.splice(index, 1)[0]!)
          this.items = items
        },
      },
      template: `<ol><EditSortableItem v-for="(item, index) in items" :key="item" :first="index === 0"
        :label="item" :last="index === items.length - 1" @move="d => move(index, d)" /></ol>`,
    })
    const wrapper = await mountSuspended(List, { attachTo: document.body })

    await wrapper.get('[aria-label="Move Grace up"]').trigger('click')
    await new Promise(resolve => setTimeout(resolve))

    expect(wrapper.findAll('li').map(li => li.find('button').attributes('aria-label'))).toEqual(['Move Grace up', 'Move Ada up'])
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Move Grace down')
    wrapper.unmount()
  })
})

describe('Focus after saving a panel', () => {
  it('returns focus to the tab button, even when the page refresh renders it anew', async () => {
    const { focusEditAction, editActionId } = await import('../../../layers/editorial/app/utils/editActionFocus')
    const action = { key: 'order', tooltip: '', ariaLabel: 'Reorder', icon: '', variant: 'soft', buttonClass: '', paragraphId: 12 } as const
    const fresh = document.createElement('button')

    fresh.dataset.editAction = editActionId(action as never)
    document.body.append(fresh)
    await focusEditAction(action as never)

    expect(document.activeElement).toBe(fresh)
    fresh.remove()
  })
})
