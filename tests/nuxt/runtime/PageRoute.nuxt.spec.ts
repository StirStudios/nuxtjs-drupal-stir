import { clearError, useError, useNuxtApp, useRoute } from '#imports'
import { describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, inject, ref } from 'vue'
import PageRoute from '../../../layers/theme/app/components/Drupal/PageRoute.vue'
import { drupalPageKey } from '../../../layers/theme/app/utils/drupalPage'
import { layoutEditLinksKey, presentationEditTargetsKey } from '../../../layers/theme/app/utils/layoutEditLinks'
import { pageRefreshKey } from '../../../layers/theme/app/utils/pageRefresh'

const state = vi.hoisted(() => ({ fetchPage: vi.fn(), getPage: vi.fn(), navigateTo: vi.fn(), refreshNuxtData: vi.fn() }))

mockNuxtImport('useStirDrupalCe', () => () => ({
  fetchPage: state.fetchPage,
  getPage: state.getPage,
  renderCustomElements: () => h('p', 'Page content'),
  usePageHead: vi.fn(),
}))

mockNuxtImport('refreshNuxtData', () => state.refreshNuxtData)
mockNuxtImport('navigateTo', () => state.navigateTo)

const Probe = defineComponent({
  setup() {
    const page = inject(drupalPageKey)
    const layouts = inject(layoutEditLinksKey)
    const presentations = inject(presentationEditTargetsKey)

    return () => h('p', { id: 'edit-targets', 'data-page-title': page?.value.title }, `${layouts?.value.get('destination')?.editLink}:${presentations?.value.get('/edit/destination')?.paragraphId}`)
  },
})
const Layout = defineComponent({
  props: ['name'],
  setup(props, { slots }) {
    return () => h('div', { 'data-layout': props.name }, slots.default?.())
  },
})

describe('Drupal PageRoute ownership', () => {
  it('renders editor targets, without writing the layout, independently of shared current-page state', async () => {
    state.getPage.mockReturnValue(ref({ page_layout: 'links', content: {} }))
    state.fetchPage.mockResolvedValue(ref({
      page_layout: 'clear',
      title: 'Destination',
      content: {
        element: 'paragraph-layout',
        props: { uuid: 'destination', editLink: '/edit/destination', presentationEdit: { paragraphId: 42 } },
      },
    }))
    const layoutBefore = useRoute().meta.layout
    const wrapper = await mountSuspended(PageRoute, {
      global: { stubs: { NuxtLayout: Layout } },
      slots: { default: () => h(Probe) },
    })

    // app.vue renders the layout, chosen in route middleware before render.
    // The page never writes it: a late write lands on whichever route is current.
    expect(useRoute().meta.layout).toBe(layoutBefore)
    expect(wrapper.get('#edit-targets').text()).toBe('/edit/destination:42')
    expect(wrapper.get('#edit-targets').attributes('data-page-title')).toBe('Destination')
    expect(state.getPage).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('refreshes the page through its keyed useFetch data', async () => {
    let refresh: (() => Promise<void>) | undefined
    const RefreshProbe = defineComponent({
      setup() {
        refresh = inject<() => Promise<void>>(pageRefreshKey)
        return () => h('p')
      },
    })

    state.refreshNuxtData.mockReset()
    state.fetchPage.mockResolvedValue(ref({ key: 'page:/about', page_layout: 'clear', content: {} }))
    const wrapper = await mountSuspended(PageRoute, {
      global: { stubs: { NuxtLayout: Layout } },
      slots: { default: () => h(RefreshProbe) },
    })

    await refresh?.()

    expect(state.refreshNuxtData).toHaveBeenCalledWith(expect.arrayContaining(['page:/about']))
    wrapper.unmount()
  })

  it('follows the redirect a save causes, such as a new title\'s URL alias', async () => {
    let refresh: (() => Promise<void>) | undefined
    const RefreshProbe = defineComponent({
      setup() {
        refresh = inject<() => Promise<void>>(pageRefreshKey)
        return () => h('p')
      },
    })
    const data = useNuxtApp().payload.data

    state.fetchPage.mockResolvedValue(ref({ key: 'page:/old', page_layout: 'clear', content: {} }))
    state.refreshNuxtData.mockImplementation(async () => {
      data['page:/old'] = { redirect: { url: '/events/new-alias', statusCode: 301 } }
    })
    const wrapper = await mountSuspended(PageRoute, {
      global: { stubs: { NuxtLayout: Layout } },
      slots: { default: () => h(RefreshProbe) },
    })

    await refresh?.()

    expect(state.navigateTo).toHaveBeenCalledWith('/events/new-alias', expect.objectContaining({ replace: true }))
    state.refreshNuxtData.mockReset()
    delete data['page:/old']
    wrapper.unmount()
  })

  it('answers 404 when the CMS returns JSON that is not a page', async () => {
    state.fetchPage.mockResolvedValue(ref([{ title: 'Home', relative: '/' }]))

    const wrapper = await mountSuspended(PageRoute, {
      global: { stubs: { NuxtLayout: Layout } },
    })

    expect(useError().value).toMatchObject({ statusCode: 404 })
    clearError()
    wrapper.unmount()
  })
})
