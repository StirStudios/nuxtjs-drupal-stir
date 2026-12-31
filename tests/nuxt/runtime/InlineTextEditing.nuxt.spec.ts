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

describe('one-line editing', () => {
  it('edits a short value on one line, names it, and saves with Enter', async () => {
    const { registerEndpoint } = await import('@nuxt/test-utils/runtime')
    const { default: EditText } = await import('../../../layers/editorial/app/components/Edit/Text.vue')
    const posted: unknown[] = []

    registerEndpoint('/api/formatted-text/node/4/field_price', {
      method: 'POST',
      handler: async (event) => {
        const { readBody } = await import('h3')

        posted.push(await readBody(event))
        return { ok: true, text: '$90' }
      },
    })

    const wrapper = await mountSuspended(EditText, {
      props: {
        editTarget: { entityType: 'node', entityId: '4', fieldName: 'field_price', editorMode: 'line' },
        label: 'price',
        sourceText: '$85',
      },
    })
    const input = wrapper.get('input[aria-label="Edit price"]')

    expect(wrapper.find('textarea').exists()).toBe(false)
    await input.setValue('$90')
    await input.trigger('keydown', { key: 'Enter' })
    await new Promise(resolve => setTimeout(resolve, 50))

    expect(posted).toHaveLength(1)
    expect(JSON.stringify(posted[0])).toContain('$90')
  })
})

describe('child items of a paragraph', () => {
  it('edits a timeline item\'s text in place and shows no made-up date', async () => {
    const DrupalMarkup = (await import('../../../layers/theme/app/components/global/drupal-markup.vue')).default
    const itemTarget = { entityType: 'paragraph', entityId: '369', fieldName: 'field_text', editorMode: 'formatted' }
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        const { renderCustomElementsToVNodes } = useDrupalElements()

        return () => renderCustomElementsToVNodes({
          element: 'paragraph-timeline',
          props: { id: 373 },
          slots: {
            timeline: [
              { element: 'paragraph-timeline-item', props: { header: 'Founded', text: '<p>Story</p>', textEdit: itemTarget } },
              { element: 'paragraph-timeline-item', props: { header: 'Later', text: '<p>More</p>' } },
            ],
          },
        } as never, true) as VNode
      },
    }))

    const markups = wrapper.findAllComponents(DrupalMarkup)

    expect(markups.map(markup => markup.props('editTarget'))).toEqual([itemTarget])
    expect(wrapper.text()).toContain('More')
    expect(wrapper.text()).not.toContain('Present')
  })
})

describe('heading editing', () => {
  it('edits on one line, keeps the stored level, and shows the heading without it', async () => {
    const { registerEndpoint } = await import('@nuxt/test-utils/runtime')
    const { default: EditText } = await import('../../../layers/editorial/app/components/Edit/Text.vue')
    const posted: unknown[] = []

    registerEndpoint('/api/formatted-text/paragraph/369/field_header', {
      method: 'POST',
      handler: async (event) => {
        const { readBody } = await import('h3')

        posted.push(await readBody(event))
        return { ok: true }
      },
    })

    const wrapper = await mountSuspended(EditText, {
      props: {
        editTarget: { entityType: 'paragraph', entityId: '369', fieldName: 'field_header', editorMode: 'heading' },
        label: 'heading',
        sourceText: 'h4|Founded',
      },
    })
    const input = wrapper.get('input[aria-label="Edit heading"]')

    expect((input.element as HTMLInputElement).value).toBe('Founded')
    await input.setValue('Opened')
    await input.trigger('keydown', { key: 'Enter' })
    await new Promise(resolve => setTimeout(resolve, 50))

    expect(JSON.stringify(posted[0])).toContain('h4|Opened')
    expect(wrapper.emitted('saved')?.[0]).toEqual(['Opened'])
  })
})
