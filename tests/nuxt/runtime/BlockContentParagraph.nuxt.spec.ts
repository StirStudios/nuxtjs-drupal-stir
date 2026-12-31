import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import BlockContentParagraph from '../../../layers/theme/app/components/global/BlockContentParagraph.vue'
import EditLink from '../../../layers/editorial/app/components/Edit/Link.vue'
import DrupalMarkup from '../../../layers/theme/app/components/global/drupal-markup.vue'

describe('BlockContentParagraph (Nuxt runtime)', () => {
  it('renders every exposed block-content field in producer order', async () => {
    const wrapper = await mountSuspended(BlockContentParagraph, {
      slots: {
        heading: '<h2>Reusable promotion</h2>',
        body: '<p>Direct block body</p>',
        action: '<a href="/contact">Contact us</a>',
      },
    })

    expect(wrapper.text()).toContain('Reusable promotion')
    expect(wrapper.text()).toContain('Direct block body')
    expect(wrapper.get('a').attributes('href')).toBe('/contact')
    expect(wrapper.html().indexOf('Reusable promotion')).toBeLessThan(
      wrapper.html().indexOf('Direct block body'),
    )
  })

  it('renders mixed direct fields and composed content exactly once', async () => {
    const wrapper = await mountSuspended(BlockContentParagraph, {
      slots: {
        heading: '<h2>Reusable promotion</h2>',
        body: '<p>Direct block body</p>',
        paragraphBlock: '<section>Composed block content</section>',
      },
    })

    expect(wrapper.text().match(/Reusable promotion/g)).toHaveLength(1)
    expect(wrapper.text().match(/Direct block body/g)).toHaveLength(1)
    expect(wrapper.text().match(/Composed block content/g)).toHaveLength(1)
  })

  it('gives a block sent as paragraphs the edit tab Drupal sends', async () => {
    const wrapper = await mountSuspended(BlockContentParagraph, { props: { id: 3, editLink: '/block/3?destination=/' }, shallow: true })

    expect(wrapper.findComponent(EditLink).props('link')).toBe('/block/3?destination=/')
  })

  it('outlines only the block: its tab sits inside the block\'s own element', async () => {
    const block = await mountSuspended(BlockContentParagraph, { props: { id: 3, editLink: '/block/3?destination=/' }, shallow: true })
    const markup = await mountSuspended(DrupalMarkup, { props: { content: '<p>Contact</p>', editLink: '/block/3?destination=/' }, shallow: true })

    expect(block.element.tagName).toBe('DIV')
    expect(block.element.contains(block.findComponent(EditLink).element)).toBe(true)
    expect(markup.element.tagName).toBe('DIV')
    expect(markup.element.contains(markup.findComponent(EditLink).element)).toBe(true)
  })

  it('adds no element around HTML that has no tab', async () => {
    const wrapper = await mountSuspended(DrupalMarkup, { props: { content: '<p>Contact</p>' } })

    expect(wrapper.text()).toBe('Contact')
    expect(wrapper.findAll('div')).toHaveLength(1)
  })

  it('gives a block sent as finished HTML the edit tab Drupal sends', async () => {
    const wrapper = await mountSuspended(DrupalMarkup, { props: { content: '<p>Contact</p>', editLink: '/block/3?destination=/' }, shallow: true })

    expect(wrapper.findComponent(EditLink).props('link')).toBe('/block/3?destination=/')
  })

  it('shows visitors no tab', async () => {
    const wrapper = await mountSuspended(DrupalMarkup, { props: { content: '<p>Contact</p>' }, shallow: true })

    expect(wrapper.findComponent(EditLink).exists()).toBe(false)
  })
})
