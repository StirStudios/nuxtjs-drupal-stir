import { describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError } from 'h3'
import { defineComponent, h } from 'vue'
import { useDrupalElements } from '../../../layers/theme/app/composables/useDrupalElements'
import { useDrupalPageNodes } from '../../../layers/theme/app/composables/useDrupalPageNodes'

const render = (content: unknown) => mountSuspended(defineComponent({
  setup() {
    const { renderCustomElements } = useDrupalElements()

    return () => h('div', { id: 'root' }, [renderCustomElements(content as never)])
  },
}))

describe('useDrupalElements', () => {
  it('renders an element whose props Drupal sent as an empty PHP array', async () => {
    const wrapper = await render({ element: 'drupal-markup', props: [], slots: { default: 'Empty props' } })

    expect(wrapper.get('#root').text()).toContain('Empty props')
  })

  it('renders nothing for content without an element, as a redirect page sends', async () => {
    const wrapper = await render({ props: [], slots: { section: [] } })

    expect(wrapper.get('#root').text()).toBe('')
  })

  it('renders an unknown bundle through its Default fallback', async () => {
    const { resolveCustomElement } = useDrupalElements()

    expect(resolveCustomElement('paragraph-not-a-real-bundle')).toBe(resolveCustomElement('paragraph-default'))
  })

  it('renders a paragraph as a page section, outside any hydration', async () => {
    const wrapper = await render([
      { element: 'paragraph-text', props: { text: '<p>First section</p>' } },
      { element: 'paragraph-text', props: { text: '<p>Second section</p>' } },
    ])

    expect(wrapper.text()).toContain('First section')
    expect(wrapper.text()).toContain('Second section')
  })

  it('lets a page component find the paragraphs inside its page sections', async () => {
    const found: Record<string, unknown> = {}

    await mountSuspended(defineComponent({
      setup() {
        const { renderCustomElementsToVNodes } = useDrupalElements()
        const nodes = useDrupalPageNodes(() => [renderCustomElementsToVNodes([
          {
            element: 'paragraph-accordion',
            props: { id: '1' },
            slots: { items: [{ element: 'paragraph-accordion-item', props: { header: 'Service', text: '<p>Body</p>' } }] },
          },
          { element: 'paragraph-text', props: { text: '<p>Text</p>' } },
        ] as never)].flat() as never)

        found.headers = nodes.filter(node => nodes.propOf(node, 'header') === 'Service').length
        found.texts = nodes.text().length

        return () => h('div')
      },
    }))

    expect(found).toEqual({ headers: 1, texts: 2 })
  })

  it('wakes hero and webform sections at once by default', () => {
    expect(useAppConfig().stirTheme.sections.hydrateImmediately).toEqual(expect.arrayContaining(['paragraph-hero', 'paragraph-webform', 'paragraph-view']))
  })

  it('fetches a menu through the layer\'s proxy', async () => {
    registerEndpoint('/api/menu/api/menu_items/elements-test', () => [{ title: 'From the proxy' }])

    const wrapper = await mountSuspended(defineComponent({
      async setup() {
        const { data } = await useDrupalElements().useMenu('elements-test')

        return () => h('p', data.value[0]?.title)
      },
    }))

    expect(wrapper.text()).toBe('From the proxy')
  })

  // ofetch 2, which some sites' browser bundles use, drops a `/api/menu` base
  // from `/api/menu_items`. The signed-in browser then gets no menu.
  it('fetches a menu by its full path, whatever the fetch library does with a base', async () => {
    const $fetch = vi.fn().mockResolvedValue([])

    await mountSuspended(defineComponent({
      async setup() {
        await useDrupalElements().useMenu('elements-path', { $fetch: $fetch as never })

        return () => h('p')
      },
    }))

    expect($fetch).toHaveBeenCalledWith(
      '/api/menu/api/menu_items/elements-path',
      expect.not.objectContaining({ baseURL: expect.stringContaining('menu') }),
    )
  })

  it('gives an empty menu when the fetch fails', async () => {
    registerEndpoint('/api/menu/api/menu_items/elements-missing', () => {
      throw createError({ statusCode: 404 })
    })

    const wrapper = await mountSuspended(defineComponent({
      async setup() {
        const { data, error } = await useDrupalElements().useMenu('elements-missing')

        return () => h('p', `${data.value.length} ${Boolean(error.value)}`)
      },
    }))

    expect(wrapper.text()).toBe('0 true')
  })
})
