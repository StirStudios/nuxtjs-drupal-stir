import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, onMounted } from 'vue'
import DrupalViewDisplay from '../../../layers/theme/app/components/Drupal/ViewDisplay.vue'

const state = vi.hoisted(() => ({
  api: vi.fn(),
  mounts: [] as string[],
}))

mockNuxtImport('$fetch', () => state.api)
mockNuxtImport('takesDrupalPageLayout', () => () => false)

enableAutoUnmount(afterEach)

const TestRow = defineComponent({
  name: 'StirPagingRow',
  props: { uuid: { type: String, default: '' } },
  setup(props) {
    onMounted(() => state.mounts.push(props.uuid))

    return () => h('article', { 'data-row': props.uuid }, props.uuid)
  },
})

const row = (uuid: string) => ({ element: 'stir-paging-row', props: { uuid } })

function viewResponse(page: number, uuids: string[]) {
  return {
    content: {
      element: 'drupal-view-default',
      props: { viewId: 'podcasts', displayId: 'block_1', pager: { current: page, totalPages: 3 } },
      slots: { rows: uuids.map(row) },
    },
  }
}

describe('DrupalViewDisplay paging (Nuxt runtime)', () => {
  beforeEach(async () => {
    state.api.mockReset()
    state.mounts.length = 0
    sessionStorage.clear()
    useNuxtApp().vueApp.component('StirPagingRow', TestRow)
    await useRouter().replace({ path: '/' })
  })

  it('keeps the current rows until the next page arrives, then swaps them once', async () => {
    let resolvePage!: (value: unknown) => void

    state.api.mockReturnValueOnce(new Promise((resolve) => { resolvePage = resolve }))
    state.api.mockResolvedValue(viewResponse(1, ['b', 'c']))

    const wrapper = await mountSuspended(DrupalViewDisplay, {
      route: '/podcasts',
      props: { paragraphId: 42, viewId: 'podcasts', displayId: 'block_1', pager: { current: 0, totalPages: 3 } },
      slots: { rows: () => ['a', 'b'].map(uuid => h(TestRow, { key: uuid, uuid })) },
    })
    const rows = () => wrapper.findAll('article').map(item => item.attributes('data-row'))
    const seen: number[] = []
    const observer = new MutationObserver(() => seen.push(rows().length))

    observer.observe(wrapper.element, { childList: true, subtree: true })

    const link = wrapper.get('a[href*="podcasts_p42_page=1"]')

    await link.trigger('click')
    await flushPromises()

    // While the next page loads, the cards on screen stay.
    expect(rows()).toEqual(['a', 'b'])
    expect(wrapper.get('section').attributes('aria-busy')).toBe('true')

    resolvePage(viewResponse(1, ['b', 'c']))
    await flushPromises()
    state.mounts.length = 0

    // The link's own navigation lands after the page has arrived, as it does
    // on a site, where route middleware runs first. It asks for nothing more.
    await useRouter().push(link.attributes('href')!)
    await flushPromises()
    observer.disconnect()

    expect(rows()).toEqual(['b', 'c'])
    expect(seen).not.toContain(0)
    expect(state.mounts).toEqual([])
    expect(state.api).toHaveBeenCalledTimes(1)
    expect(wrapper.get('section').attributes('aria-busy')).toBeUndefined()
  })

  it('keeps mounted the rows a new page shares with the last one', async () => {
    state.api
      .mockResolvedValueOnce(viewResponse(1, ['b', 'c']))
      .mockResolvedValueOnce(viewResponse(2, ['c', 'd']))

    const wrapper = await mountSuspended(DrupalViewDisplay, {
      route: '/podcasts',
      props: { paragraphId: 42, viewId: 'podcasts', displayId: 'block_1', pager: { current: 0, totalPages: 3 } },
      slots: { rows: () => ['a', 'b'].map(uuid => h(TestRow, { key: uuid, uuid })) },
    })

    await wrapper.get('a[href*="podcasts_p42_page=1"]').trigger('click')
    await flushPromises()
    state.mounts.length = 0

    await wrapper.get('a[href*="podcasts_p42_page=2"]').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('article').map(item => item.attributes('data-row'))).toEqual(['c', 'd'])
    expect(state.mounts).toEqual(['d'])
  })
})
