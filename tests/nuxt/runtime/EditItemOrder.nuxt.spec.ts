import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { computed, defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import EditLink from '../../../layers/editorial/app/components/Edit/Link.vue'
import EditItemOrder from '../../../layers/editorial/app/components/Edit/ItemOrder.vue'
import { drupalViewItemOrderKey } from '../../../layers/theme/app/utils/drupalViewContext'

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

const mountCard = (itemOrder: number | null) => mountSuspended(EditLink, {
  global: {
    provide: { [drupalViewItemOrderKey as symbol]: computed(() => itemOrder) },
    stubs: { EditControls: editControlsStub, LazyEditControls: editControlsStub },
  },
  props: { link: 'https://cms.example/node/4/edit' },
  slots: { default: '<article>Card</article>' },
})

describe('View item order', () => {
  it('offers reordering on each card of a list Drupal marks orderable', async () => {
    const wrapper = await mountCard(12)

    expect(wrapper.get('[data-admin-ui-controls]').attributes('data-actions')).toBe('full:,order:12')
  })

  it('leaves cards of other lists alone', async () => {
    const wrapper = await mountCard(null)

    expect(wrapper.get('[data-admin-ui-controls]').attributes('data-actions')).toBe('full:')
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
