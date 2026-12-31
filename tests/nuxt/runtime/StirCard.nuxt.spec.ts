import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import StirCard from '../../../layers/theme/app/components/global/StirCard.vue'

describe('StirCard', () => {
  it('links the whole card once, orders its lines, and keeps undeclared props out of the markup', async () => {
    const wrapper = await mountSuspended(StirCard, {
      attrs: { imageSummary: 'x' },
      props: {
        title: 'Life drawing',
        to: '/classes/life-drawing',
        headingLevel: 2,
        linkAttrs: { 'data-site-card': '', 'data-start': 1700000000 },
        eyebrow: 'Tue 5 Nov',
        meta: ['With Sam', '', null, '$20'],
        note: 'Moved to room 2',
      },
    })
    const links = wrapper.findAll('a')

    expect(links).toHaveLength(1)
    expect(links[0]!.attributes()).toMatchObject({ 'href': '/classes/life-drawing', 'aria-label': 'Life drawing', 'data-site-card': '', 'data-start': '1700000000' })
    expect(wrapper.get('h2').text()).toBe('Life drawing')
    expect(wrapper.findAll('p').map(p => p.text())).toEqual(['Tue 5 Nov', 'With Sam', '$20', 'Moved to room 2'])
    expect(wrapper.html()).not.toContain('imagesummary')
  })

  it('emits a preventable click only for a plain left click', async () => {
    const wrapper = await mountSuspended(StirCard, { props: { title: 'A', to: '/a' } })
    const link = wrapper.get('a')

    await link.trigger('click', { button: 0, metaKey: true })
    expect(wrapper.emitted('click')).toBeUndefined()
    await link.trigger('click', { button: 0 })
    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it('always shows Cancelled beside filled badges, strikes the title, and marks the state', async () => {
    const wrapper = await mountSuspended(StirCard, {
      props: { title: 'A', cancelled: true, highlighted: true },
      slots: { 'badges': () => h('span', 'Room 1'), 'badges-end': () => h('span', 'Event') },
    })

    expect(wrapper.text()).toContain('Cancelled')
    expect(wrapper.text()).toContain('Room 1')
    expect(wrapper.text()).toContain('Event')
    expect(wrapper.get('h3').classes()).toContain('line-through')
    expect(wrapper.get('article').attributes('data-state')).toBe('cancelled highlighted')
  })

  it('shows the placeholder when the image slot renders only an empty v-if', async () => {
    const empty = await mountSuspended(StirCard, {
      props: { title: 'A' },
      slots: { image: '<img v-if="false" src="/a.jpg">', placeholder: () => h('i', { class: 'ph' }) },
    })

    expect(empty.find('.ph').exists()).toBe(true)

    const photo = await mountSuspended(StirCard, {
      props: { title: 'A' },
      slots: { image: '<img src="/a.jpg">', placeholder: () => h('i', { class: 'ph' }) },
    })

    expect(photo.find('.ph').exists()).toBe(false)
    expect(photo.find('img').exists()).toBe(true)
  })

  it('keeps the title as the link in the compact block, with its own lines', async () => {
    const wrapper = await mountSuspended(StirCard, {
      props: { title: 'Yoga', to: '/yoga', layout: 'compact', cancelled: true, meta: ['With Ana'] },
      slots: { 'compact-top': () => h('span', '9:00') },
    })

    expect(wrapper.get('h3 a').text()).toBe('Yoga')
    expect(wrapper.text()).toContain('9:00')
    expect(wrapper.text()).toContain('With Ana')
    expect(wrapper.text()).toContain('Cancelled')
    expect(wrapper.get('article').classes()).toContain('opacity-70')
  })

  it('anchors each card\'s edit tab to its own article, not to the shared parent', async () => {
    const wrapper = await mountSuspended({
      components: { StirCard },
      template: `<section>
        <StirCard title="A" layout="compact" edit-link="/node/1/edit" />
        <StirCard title="B" layout="compact" edit-link="/node/2/edit" />
        <StirCard title="C" edit-link="/node/3/edit" />
      </section>`,
    }, { attachTo: document.body, global: { stubs: { UTooltip: { template: '<slot />' } } } })
    const controls = [...wrapper.element.querySelectorAll('[data-admin-ui-controls]')]

    expect(controls).toHaveLength(3)
    for (const control of controls) expect(control.parentElement?.tagName).toBe('ARTICLE')
    expect(new Set(controls.map(control => control.parentElement)).size).toBe(3)
    wrapper.unmount()
  })

  it('lets a given compact slot replace the lines even when it renders nothing', async () => {
    const wrapper = await mountSuspended(StirCard, {
      props: { title: 'A', layout: 'compact', meta: ['$20'] },
      slots: { compact: '<p v-if="false">x</p>' },
    })

    expect(wrapper.text()).not.toContain('$20')
  })

  it('passes a site\'s class and attributes to the article and names its parts', async () => {
    const card = await mountSuspended(StirCard, {
      props: { title: 'Card title', layout: 'wide' },
      attrs: { class: 'site-hook', id: 'card-1' },
    })
    const compact = await mountSuspended(StirCard, {
      props: { title: 'Card title', layout: 'compact' },
      attrs: { class: 'site-hook' },
    })

    expect(card.get('article').classes()).toContain('site-hook')
    expect(card.get('article').attributes('id')).toBe('card-1')
    expect(card.get('article').attributes('data-slot')).toBe('root')
    expect(card.find('[data-slot="media"]').exists()).toBe(true)
    expect(card.get('[data-slot="title"]').text()).toBe('Card title')
    expect(compact.get('article').classes()).toContain('site-hook')
  })
})
