import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import type { DrupalViewControlsSlotProps } from '../../../layers/theme/app/types/View'
import DrupalViewDisplay from '../../../layers/theme/app/components/Drupal/ViewDisplay.vue'
import DrupalViewDefault from '../../../layers/theme/app/components/global/drupal-view--default.vue'

const state = vi.hoisted(() => ({
  api: vi.fn(),
}))

mockNuxtImport('$fetch', () => state.api)
// These specs cover View controls; the Drupal page-layout middleware would
// otherwise fetch the page through the same mocked $fetch on each navigation.
mockNuxtImport('takesDrupalPageLayout', () => () => false)

enableAutoUnmount(afterEach)

const viewProps = {
  paragraphId: 42,
  viewId: 'testimonials',
  displayId: 'block_1',
  exposedFilters: [
    {
      label: 'Category',
      queryParamName: 'category',
      options: {
        news: 'News',
        events: 'Events',
      },
      submittedValues: ['events'],
    },
  ],
  exposedSorts: [
    {
      label: 'Newest',
      sortByValue: 'created',
      submittedOrder: 'ASC',
      queryParamSortBy: 'sort_by',
      queryParamSortOrder: 'sort_order',
      sortOrderOptions: {
        ASC: 'Ascending',
        DESC: 'Descending',
      },
    },
  ],
  pager: {
    current: 0,
    totalPages: 3,
  },
}

function viewResponse(page: number) {
  return {
    content: {
      element: 'drupal-view-default',
      props: {
        viewId: 'testimonials',
        displayId: 'block_1',
        pager: { current: page, totalPages: 4 },
      },
      slots: {
        rows: [{ element: 'stir-test-row', props: { id: `row-${page}` } }],
      },
    },
  }
}

function mountWithControls(route = '/work') {
  const received: { current?: DrupalViewControlsSlotProps } = {}
  const wrapper = mountSuspended(DrupalViewDefault, {
    route,
    props: viewProps,
    slots: {
      controls: (controls: DrupalViewControlsSlotProps) => {
        received.current = controls

        return h('div', { class: 'custom-controls' }, controls.activeFilters.map(filter =>
          h('button', { 'aria-label': filter.removeLabel, type: 'button' }, filter.label),
        ))
      },
    },
  })

  return { received, wrapper }
}

describe('DrupalViewDisplay controls slot (Nuxt runtime)', () => {
  beforeEach(async () => {
    vi.useRealTimers()
    state.api.mockReset()
    sessionStorage.clear()
    await useRouter().replace({ path: '/' })
  })

  it('names its view and display on its wrapper for site styling', async () => {
    const view = await mountSuspended(DrupalViewDisplay, { route: '/work', props: viewProps })
    const section = view.find('section')

    expect(section.attributes('data-view')).toBe('testimonials')
    expect(section.attributes('data-display')).toBe('block_1')
  })

  it('keeps Drupal spacing on a View whose site renders its own grid', async () => {
    const withGrid = await mountSuspended(DrupalViewDisplay, {
      route: '/work',
      props: { ...viewProps, spacingTop: 'small', spacingBottom: 'small' },
      slots: { grid: () => h('div', { class: 'site-grid' }) },
    })
    const withoutGrid = await mountSuspended(DrupalViewDisplay, {
      route: '/work',
      props: { ...viewProps, spacingTop: 'small', spacingBottom: 'small' },
    })

    expect(withGrid.get('section').classes()).toEqual(expect.arrayContaining(['pt-5', 'pb-5']))
    // The default grid applies it itself, so the View stays as it was.
    expect(withoutGrid.get('section').classes()).not.toContain('pt-5')
  })

  it('keeps row reveal delays short however many rows a View has', async () => {
    const delays: number[] = []

    await mountSuspended(DrupalViewDisplay, {
      route: '/work',
      props: { ...viewProps, direction: 'fade-up' },
      slots: {
        rows: () => [h('div', 'Row')],
        grid: ({ getRowMotionProps }: { getRowMotionProps: (index: number) => { transition?: { delay?: number } } }) => {
          delays.length = 0
          for (let index = 0; index < 24; index += 1) {
            delays.push(getRowMotionProps(index).transition?.delay ?? 0)
          }
          return h('div', { class: 'site-grid' })
        },
      },
    })

    // Dense stagger: rows reveal in short groups, not one long cascade.
    expect(delays[1]).toBeGreaterThan(delays[0]!)
    expect(Math.max(...delays)).toBeLessThan(0.2)
  })

  it('shows the site skeleton while results load', async () => {
    state.api.mockReturnValue(new Promise(() => {}))
    const received: { current?: DrupalViewControlsSlotProps } = {}
    const wrapper = await mountSuspended(DrupalViewDisplay, {
      route: '/work',
      props: viewProps,
      slots: {
        controls: (controls: DrupalViewControlsSlotProps) => {
          received.current = controls

          return h('div')
        },
        skeleton: () => h('div', { class: 'site-skeleton' }),
      },
    })

    vi.useFakeTimers()
    received.current!.setFilter({ key: 'category', value: 'news' })
    await vi.advanceTimersByTimeAsync(200)
    await nextTick()

    expect(wrapper.find('.site-skeleton').exists()).toBe(true)
    expect(wrapper.find('.item [data-slot="base"]').exists()).toBe(false)
  })

  it('shows an empty View its own or the default message on first load', async () => {
    const empty = { paragraphId: 42, viewId: 'testimonials', displayId: 'block_1' }
    const standard = await mountSuspended(DrupalViewDefault, { route: '/work', props: empty })

    expect(standard.text()).toContain('No results found')
    expect(standard.text()).not.toContain('Try changing filters')

    const configured = await mountSuspended(DrupalViewDefault, { route: '/work', props: { ...empty, noResults: 'No testimonials yet.' } })

    expect(configured.text()).toContain('No testimonials yet.')

    const filtered = await mountSuspended(DrupalViewDefault, { route: '/work', props: viewProps })

    expect(filtered.text()).toContain('Try changing filters')

    const ownGrid = await mountSuspended(DrupalViewDisplay, {
      route: '/work',
      props: { ...empty, title: 'Coming up' },
      slots: { grid: () => h('div') },
    })

    expect(ownGrid.find('h2').text()).toBe('Coming up')
    expect(ownGrid.text()).toContain('No results found')
  })

  it('keeps the default controls when no slot is provided', async () => {
    const wrapper = await mountSuspended(DrupalViewDefault, {
      route: '/work',
      props: viewProps,
    })

    expect(wrapper.find('section > .mb-6.space-y-4').exists()).toBe(true)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('replaces only the controls region and exposes filter state', async () => {
    const { received, wrapper: pending } = mountWithControls()
    const wrapper = await pending

    expect(wrapper.find('section > .mb-6.space-y-4').exists()).toBe(false)
    expect(wrapper.get('.custom-controls button').attributes('aria-label'))
      .toBe('Remove Category: Events')
    expect(wrapper.get('[role="status"]').text()).toBe('')
    expect(received.current).toMatchObject({
      filters: [{ queryParamName: 'category', label: 'Category' }],
      filterValues: { category: 'events' },
      sort: { queryParamSortBy: 'sort_by' },
      sortValues: { sort_by: 'created', sort_order: 'ASC' },
      activeFilters: [{ filterKey: 'category', label: 'Events', value: 'events' }],
      isLoading: false,
    })
    expect(wrapper.findAll('nav a').map(link => link.attributes('href')))
      .toContain('/work?testimonials_p42_category=events&testimonials_p42_sort_by=created&testimonials_p42_sort_order=ASC&testimonials_p42_page=1')
  })

  it('applies slot actions through the shared view state and announces results', async () => {
    state.api.mockResolvedValue(viewResponse(0))

    const { received, wrapper: pending } = mountWithControls()
    const wrapper = await pending
    const controls = () => received.current!

    vi.useFakeTimers()
    controls().setSort({ key: 'sort_order', value: 'DESC' })
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()
    controls().removeFilter(controls().activeFilters[0]!)
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()

    expect(useRoute().query).toMatchObject({
      testimonials_p42_sort_order: 'DESC',
    })
    expect(state.api).toHaveBeenLastCalledWith('/api/view/42', expect.objectContaining({
      query: { sort_by: 'created', sort_order: 'DESC' },
    }))
    expect(controls().activeFilters).toEqual([])
    expect(wrapper.get('[role="status"]').text()).toBe('Results updated')

    controls().resetFilters()
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()

    expect(controls().filterValues).toEqual({ category: 'events' })
    expect(controls().sortValues).toEqual({ sort_by: 'created', sort_order: 'DESC' })

    controls().resetSort()
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()

    expect(controls().sortValues).toEqual({ sort_by: 'created', sort_order: 'ASC' })
    expect(state.api).toHaveBeenLastCalledWith('/api/view/42', expect.objectContaining({
      query: { category: 'events', sort_by: 'created', sort_order: 'ASC' },
    }))
  })

  it('keeps initial page resolution and crawlable pager links with custom controls', async () => {
    state.api.mockResolvedValue(viewResponse(2))

    const { wrapper: pending } = mountWithControls('/work?testimonials_p42_page=2')
    const wrapper = await pending

    await nextTick()

    expect(state.api).toHaveBeenCalledTimes(1)
    expect(state.api).toHaveBeenCalledWith('/api/view/42', expect.objectContaining({
      query: expect.objectContaining({ page: '2' }),
    }))
    expect(wrapper.find('.custom-controls').exists()).toBe(true)

    const destinations = wrapper.findAll('nav a').map(link => link.attributes('href'))

    expect(destinations).toContain('/work?testimonials_p42_category=events&testimonials_p42_sort_by=created&testimonials_p42_sort_order=ASC')
    expect(destinations).toContain('/work?testimonials_p42_category=events&testimonials_p42_sort_by=created&testimonials_p42_sort_order=ASC&testimonials_p42_page=3')
  })
})
