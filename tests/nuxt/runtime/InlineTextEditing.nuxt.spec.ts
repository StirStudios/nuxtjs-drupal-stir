import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import type { VNode } from 'vue'
import { useDrupalElements } from '../../../layers/theme/app/composables/useDrupalElements'
import EditableText from '../../../layers/theme/app/components/global/EditableText.vue'

const target = { entityType: 'node', entityId: '4', fieldName: 'body', editorMode: 'formatted' }

// The vnodes the renderer gives each slot, keyed by slot name.
async function renderedSlots(content: unknown): Promise<Record<string, VNode[]>> {
  let slots: Record<string, VNode[]> = {}

  await mountSuspended(defineComponent({
    setup() {
      const { renderCustomElementsToVNodes } = useDrupalElements()
      const node = renderCustomElementsToVNodes(content as never, true) as VNode
      const children = (node.children ?? {}) as Record<string, () => VNode | VNode[]>

      slots = Object.fromEntries(Object.entries(children)
        .filter(([, fn]) => typeof fn === 'function')
        .map(([name, fn]) => [name, ([] as VNode[]).concat(fn())]))

      return () => h('div')
    },
  }))

  return slots
}

describe('inline text editing from Drupal edit targets', () => {
  it('gives a slot\'s markup the target Drupal sent beside it', async () => {
    const slots = await renderedSlots({
      element: 'node-article',
      props: { bodyEdit: target },
      slots: { body: '<p>Body</p>', summary: '<p>No target</p>' },
    })

    expect(slots.body?.[0]?.props).toMatchObject({ content: '<p>Body</p>', editTarget: target })
    expect(slots.summary?.[0]?.props).toEqual({ content: '<p>No target</p>' })
  })

  it('accepts the one-item list Drupal often sends, but not mixed content', async () => {
    const slots = await renderedSlots({
      element: 'node-article',
      props: { bodyEdit: target, tabsEdit: target },
      slots: { body: ['<p>Body</p>'], tabs: ['<p>One</p>', '<p>Two</p>'] },
    })

    expect(slots.body?.flat()[0]?.props).toMatchObject({ editTarget: target })
    expect(slots.tabs?.flat().every(node => !node.props?.editTarget)).toBe(true)
  })

  it('leaves card text alone', async () => {
    const slots = await renderedSlots({
      element: 'node-article',
      props: { type: 'teaser', bodyEdit: target },
      slots: { body: '<p>Card</p>' },
    })

    expect(slots.body?.[0]?.props).toEqual({ content: '<p>Card</p>' })
  })

  it('shows visitors a short value without any edit control', async () => {
    const wrapper = await mountSuspended(EditableText, { props: { value: '$20', label: 'price' } })

    expect(wrapper.text()).toBe('$20')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('shows visitors nothing for an empty value, even with a target', async () => {
    const wrapper = await mountSuspended(EditableText, { props: { value: '', editTarget: target, label: 'price' } })

    expect(wrapper.text()).toBe('')
  })
})
