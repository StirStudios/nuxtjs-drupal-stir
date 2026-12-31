import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { cloneVNode, defineComponent, h } from 'vue'
import { UApp } from '#components'
import EditLink from '../../../layers/editorial/app/components/Edit/Link.vue'
import { useDrupalElements } from '../../../layers/theme/app/composables/useDrupalElements'

const target = {
  entityType: 'paragraph',
  entityId: '7',
  fieldName: 'field_media',
  cardinality: -1,
  bundles: [{ id: 'image', label: 'Image', kind: 'image', upload: true, extensions: 'jpg', maxBytes: 0, altRequired: true }],
}

async function render(content: unknown) {
  return mountSuspended(defineComponent({
    setup() {
      const { renderCustomElements } = useDrupalElements()

      return () => h(UApp, {}, { default: () => renderCustomElements(content as never) })
    },
  }))
}

describe('the images tab from the renderer', () => {
  it('gives an element\'s own tab the images target Drupal sends beside its field', async () => {
    const wrapper = await render({
      element: 'paragraph-hero',
      props: { id: 7, editLink: '/stir_layout_builder/node/2015/paragraphs/7/edit', mediaMediaEdit: target },
      slots: {},
    })

    expect(wrapper.find('[aria-label="Change the images in this block"]').exists()).toBe(true)
  })

  it('does not hand it on to elements nested inside', async () => {
    const wrapper = await render({
      element: 'paragraph-hero',
      props: { id: 7, editLink: '/stir_layout_builder/node/2015/paragraphs/7/edit', mediaMediaEdit: target },
      slots: {
        footer: [{ element: 'paragraph-text', props: { id: 8, editLink: '/paragraph/8/edit', text: '<p>Inside</p>' } }],
      },
    })

    expect(wrapper.findAll('[aria-label="Change the images in this block"]')).toHaveLength(1)
  })

  it('shows no images tab without a target', async () => {
    const wrapper = await render({ element: 'paragraph-hero', props: { id: 7, editLink: '/stir_layout_builder/node/2015/paragraphs/7/edit' }, slots: {} })

    expect(wrapper.find('[aria-label="Change the images in this block"]').exists()).toBe(false)
  })

  // An editor's payload with real images: the images tab must not change what
  // the components draw from their slots.
  const image = (n: number) => ({ element: 'media-image', props: { src: `/files/${n}.jpg`, alt: `Image ${n}`, width: 1600, height: 900 } })
  const srcs = (wrapper: Awaited<ReturnType<typeof render>>) =>
    wrapper.findAll('img').map(img => img.attributes('src') ?? '').filter(Boolean)

  it('keeps a Hero\'s image for editors', async () => {
    const wrapper = await render({
      element: 'paragraph-hero',
      props: { id: 7, editLink: '/stir_layout_builder/node/2015/paragraphs/7/edit', mediaMediaEdit: target },
      slots: { media: [image(1)] },
    })

    expect(srcs(wrapper).some(src => src.includes('/files/1.jpg'))).toBe(true)
    expect(wrapper.find('[aria-label="Change the images in this block"]').exists()).toBe(true)
  })

  it('keeps both of a Media block\'s images for editors', async () => {
    const wrapper = await render({
      element: 'paragraph-media',
      props: { id: 9, editLink: '/stir_layout_builder/node/2015/paragraphs/9/edit', mediaMediaEdit: { ...target, entityId: '9' } },
      slots: { media: [image(2), image(3)] },
    })
    const shown = srcs(wrapper)

    expect(shown.some(src => src.includes('/files/2.jpg'))).toBe(true)
    expect(shown.some(src => src.includes('/files/3.jpg'))).toBe(true)
    expect(wrapper.findAll('img').every(img => Boolean(img.attributes('src')))).toBe(true)
  })

  it('keeps a carousel\'s slides and each slide\'s images tab', async () => {
    const slide = (n: number) => ({
      element: 'paragraph-carousel-item',
      props: { id: 20 + n, editLink: `/paragraph/${20 + n}/edit`, mediaMediaEdit: { ...target, entityId: String(20 + n) } },
      slots: { media: [image(n)] },
    })
    const wrapper = await render({
      element: 'paragraph-carousel',
      props: { id: 19, editLink: '/paragraph/19/edit' },
      slots: { items: [slide(4), slide(5)] },
    })
    const shown = srcs(wrapper)

    expect(shown.some(src => src.includes('/files/4.jpg'))).toBe(true)
    expect(shown.some(src => src.includes('/files/5.jpg'))).toBe(true)
  })

  it.each(['carousel', 'marquee'])('gives each %s slide its own images field, never the carousel\'s', async (presentation) => {
    const slide = (n: number) => ({
      element: 'paragraph-carousel-item',
      props: { id: 20 + n, editLink: `/paragraph/${20 + n}/edit`, mediaMediaEdit: { ...target, entityId: String(20 + n) } },
      slots: { media: [image(n)] },
    })
    const wrapper = await render({
      element: 'paragraph-carousel',
      props: { id: 19, presentation, editLink: '/paragraph/19/edit', mediaMediaEdit: { ...target, entityId: '19' } },
      slots: { items: [slide(4), slide(5)] },
    })
    const targets = wrapper.findAllComponents(EditLink)
      .map(link => (link.vm as unknown as { $: { setupState: { mediaEdit?: { entityId: string } | null } } }).$.setupState.mediaEdit?.entityId)
      .filter(Boolean)

    expect(targets).not.toContain('19')
    expect(new Set(targets)).toEqual(new Set(['24', '25']))
  })

  it('finds a card\'s images field through rows a View re-maps, and only its own', async () => {
    const nodeTarget = (id: string) => ({ ...target, entityType: 'node', entityId: id })
    // Like a site's card: its own component, a tab with an edit link and no id.
    const Card = defineComponent({
      props: { editLink: String, imageMediaEdit: Object },
      setup: props => () => h(EditLink, { link: props.editLink }, { default: () => h('p', 'Card') }),
    })
    // Like ViewDisplay: draws cloned row nodes with extra props.
    const Rows = defineComponent({
      setup: (_, { slots }) => () => h('div', (slots.default?.() ?? []).map((row, index) => cloneVNode(row, { key: index, class: 'row' }))),
    })
    const wrapper = await mountSuspended(defineComponent({
      render: () => h(UApp, null, {
        default: () => h(Rows, null, {
          default: () => [
            h(Card, { editLink: '/node/12/edit', imageMediaEdit: nodeTarget('12') }),
            // A card inside something else's images field: never that field.
            h(Card, { editLink: '/node/13/edit', imageMediaEdit: undefined }),
          ],
        }),
      }),
    }))
    const targets = wrapper.findAllComponents(EditLink)
      .map(link => (link.vm as unknown as { $: { setupState: { mediaEdit?: { entityId: string } | null } } }).$.setupState.mediaEdit?.entityId ?? null)

    expect(targets).toEqual(['12', null])
  })
})
