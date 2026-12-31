import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import { useDrupalElements } from '../../../layers/theme/app/composables/useDrupalElements'

const target = {
  entityType: 'paragraph',
  entityId: '7',
  fieldName: 'field_media',
  cardinality: -1,
  bundles: [{ id: 'image', label: 'Image', extensions: 'jpg', maxBytes: 0, altRequired: true }],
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
      props: { id: 7, editLink: '/paragraph/7/edit', mediaMediaEdit: target },
      slots: {},
    })

    expect(wrapper.find('[aria-label="Change the images in this block"]').exists()).toBe(true)
  })

  it('does not hand it on to elements nested inside', async () => {
    const wrapper = await render({
      element: 'paragraph-hero',
      props: { id: 7, mediaMediaEdit: target },
      slots: {
        footer: [{ element: 'paragraph-text', props: { id: 8, editLink: '/paragraph/8/edit', text: '<p>Inside</p>' } }],
      },
    })

    expect(wrapper.findAll('[aria-label="Change the images in this block"]')).toHaveLength(1)
  })

  it('shows no images tab without a target', async () => {
    const wrapper = await render({ element: 'paragraph-hero', props: { id: 7, editLink: '/paragraph/7/edit' }, slots: {} })

    expect(wrapper.find('[aria-label="Change the images in this block"]').exists()).toBe(false)
  })
})
