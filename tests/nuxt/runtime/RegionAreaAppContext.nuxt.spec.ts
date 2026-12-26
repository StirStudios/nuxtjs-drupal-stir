import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { defineComponent } from 'vue'
import { getQuery } from 'h3'
import { clearNuxtData, useFetch, useRouter } from '#app'
import { flushPromises } from '@vue/test-utils'
import { useAppRegionBlocks } from '../../../layers/theme/app/composables/useAppContext'
import RegionArea from '../../../layers/theme/app/components/RegionArea.vue'

const state = vi.hoisted(() => ({
  layoutBlockCalls: 0,
  renderedBlocks: [] as unknown[],
  appContextBlocks: {
    top: [
      {
        element: 'paragraph-text',
        props: { id: 'app-context-region' },
      },
    ],
  } as Record<string, unknown[]>,
  page: {
    value: {} as Record<string, unknown>,
  },
}))

mockNuxtImport('useDrupalPage', () => {
  return () => ({
    getPage: () => state.page,
    fetchPage: vi.fn(),
    getMessages: () => ref([]),
  })
})

mockNuxtImport('useDrupalElements', () => {
  return () => ({
    getPage: () => state.page,
    renderCustomElements: (blocks: unknown) => {
      state.renderedBlocks = Array.isArray(blocks) ? blocks : []

      return {
        template: '<div class="rendered-region" />',
      }
    },
  })
})

describe('RegionArea app context fallback', () => {
  let unregisterEndpoint: (() => void) | undefined
  const wrappers: Array<{ unmount: () => void }> = []

  beforeEach(() => {
    clearNuxtData()
    state.layoutBlockCalls = 0
    state.renderedBlocks = []
    state.appContextBlocks = {
      top: [
        {
          element: 'paragraph-text',
          props: { id: 'app-context-region' },
        },
      ],
    }
    state.page.value = {}
    unregisterEndpoint?.()
    unregisterEndpoint = registerEndpoint('/api/app-context', () => {
      state.layoutBlockCalls++

      return {
        blocks: state.appContextBlocks,
      }
    })
  })

  afterEach(() => {
    wrappers.splice(0).forEach(wrapper => wrapper.unmount())
    clearNuxtData()
    unregisterEndpoint?.()
    unregisterEndpoint = undefined
  })

  it('requests and prefers app context blocks when the CE page includes a blocks payload', async () => {
    state.page.value = {
      blocks: {
        top: [
          {
            element: 'paragraph-text',
            props: { id: 'ce-region' },
          },
        ],
      },
    }

    const wrapper = await mountSuspended(RegionArea, {
      props: {
        area: 'top',
      },
    })

    wrappers.push(wrapper)
    await vi.waitFor(() => expect(state.layoutBlockCalls).toBe(1))
    await flushPromises()
    expect(state.layoutBlockCalls).toBe(1)
    expect(state.renderedBlocks).toEqual([
      {
        element: 'paragraph-text',
        props: { id: 'app-context-region' },
      },
    ])
  })

  it('renders no blocks, without throwing, when app context has no blocks at all', async () => {
    // A stale tab after a deploy can get a response without blocks.
    state.appContextBlocks = undefined as unknown as Record<string, unknown[]>

    const wrapper = await mountSuspended(RegionArea, {
      props: {
        area: 'top',
      },
    })

    wrappers.push(wrapper)
    await vi.waitFor(() => expect(state.layoutBlockCalls).toBe(1))
    await flushPromises()
    expect(state.renderedBlocks).toEqual([])
  })

  it('falls back to CE page blocks when app context has no blocks for the area', async () => {
    state.appContextBlocks = {}
    state.page.value = {
      blocks: {
        top: [
          {
            element: 'paragraph-text',
            props: { id: 'ce-region' },
          },
        ],
      },
    }

    const wrapper = await mountSuspended(RegionArea, {
      props: {
        area: 'top',
      },
    })

    wrappers.push(wrapper)
    await vi.waitFor(() => expect(state.layoutBlockCalls).toBe(1))
    await flushPromises()
    expect(state.layoutBlockCalls).toBe(1)
    expect(state.renderedBlocks).toEqual([
      {
        element: 'paragraph-text',
        props: { id: 'ce-region' },
      },
    ])
  })

  it.each(['preferred', 'empty', 'error'] as const)(
    'does not initialize CE fallback while uncached context is pending (%s)',
    async (outcome) => {
      const fallback = [{ element: 'paragraph-text', props: { id: 'ce-region' } }]

      state.page.value = { blocks: { top: fallback } }
      let release!: () => void
      const pending = new Promise<void>((resolve) => { release = resolve })

      unregisterEndpoint?.()
      unregisterEndpoint = registerEndpoint('/api/app-context', async () => {
        state.layoutBlockCalls++
        await pending
        if (outcome === 'error') return new Response('Unavailable', { status: 400 })
        return { blocks: outcome === 'preferred' ? state.appContextBlocks : {} }
      })

      const wrapper = await mountSuspended(RegionArea, { props: { area: 'top' } })

      wrappers.push(wrapper)
      try {
        await vi.waitFor(() => expect(state.layoutBlockCalls).toBe(1))
        expect(state.renderedBlocks).toEqual([])
        expect(wrapper.find('.rendered-region').exists()).toBe(false)
      } finally {
        release()
      }
      await vi.waitFor(() => expect(state.renderedBlocks).toEqual(
        outcome === 'preferred' ? state.appContextBlocks.top : fallback,
      ))
      expect(state.layoutBlockCalls).toBe(1)
    },
  )

  it.each(['empty', 'error'] as const)(
    'retains settled fallback while refreshing cached %s context',
    async (outcome) => {
      const fallback = [{ element: 'paragraph-text', props: { id: 'ce-region' } }]

      state.page.value = { blocks: { top: fallback } }
      let release!: () => void
      const pending = new Promise<void>((resolve) => { release = resolve })

      unregisterEndpoint?.()
      unregisterEndpoint = registerEndpoint('/api/app-context', async () => {
        state.layoutBlockCalls++
        if (state.layoutBlockCalls === 1) {
          if (outcome === 'error') return new Response('Unavailable', { status: 400 })
          return { blocks: {} }
        }
        await pending
        return { blocks: state.appContextBlocks }
      })
      const Harness = defineComponent({
        async setup() {
          const result = await useAppRegionBlocks('top')

          return { result }
        },
        template: '<div />',
      })
      const harness = await mountSuspended(Harness)

      wrappers.push(harness)
      const refresh = harness.vm.result.refresh()

      try {
        await vi.waitFor(() => expect(state.layoutBlockCalls).toBe(2))
        const region = await mountSuspended(RegionArea, { props: { area: 'top' } })

        wrappers.push(region)
        expect(state.renderedBlocks).toEqual(fallback)
        expect(region.find('.rendered-region').exists()).toBe(true)
      } finally {
        release()
        await refresh
      }
      await vi.waitFor(() => expect(state.renderedBlocks).toEqual(state.appContextBlocks.top))
      expect(state.layoutBlockCalls).toBe(2)
    },
  )

  it('handles a failed shared request and permits a successful retry', async () => {
    unregisterEndpoint?.()
    let fail = true

    unregisterEndpoint = registerEndpoint('/api/app-context', () => {
      state.layoutBlockCalls++
      if (fail) throw new Error('fixture unavailable')
      return { blocks: { test: [{ element: 'paragraph-text' }] } }
    })
    const Harness = defineComponent({
      async setup() {
        const result = await useAppRegionBlocks('test')

        return { result }
      },
      template: '<div />',
    })
    const wrapper = await mountSuspended(Harness)

    expect(wrapper.vm.result.error.value).toBeTruthy()
    fail = false
    await wrapper.vm.result.refresh()
    expect(wrapper.vm.result.error.value).toBeFalsy()
    expect(wrapper.vm.result.data.value).toEqual([{ element: 'paragraph-text' }])
    wrapper.unmount()
  })

  describe('client navigation', () => {
    const block = (id: string) => [{ element: 'paragraph-text', props: { id } }]
    // The next page's own regions create its context entry before the header's
    // region follows the route; without that, Nuxt carries the old data over.
    const NextPage = defineComponent({
      setup() {
        useFetch('/api/app-context', { key: 'app-context:/region-two', query: { path: '/region-two' }, dedupe: 'defer', immediate: false })
        return () => null
      },
    })
    let release: () => void
    let responses: Record<string, () => unknown>

    beforeEach(async () => {
      await useRouter().push('/region-one')
      responses = { '/region-one': () => ({ blocks: { top: block('one') } }) }
      const pending = new Promise<void>((resolve) => { release = resolve })

      unregisterEndpoint?.()
      unregisterEndpoint = registerEndpoint('/api/app-context', async (event) => {
        const path = String(getQuery(event).path)

        state.layoutBlockCalls++
        if (path === '/region-two') await pending
        return responses[path]?.()
      })
    })

    afterEach(async () => {
      release()
      await useRouter().push('/')
    })

    async function mountAndNavigate() {
      wrappers.push(await mountSuspended(NextPage, { route: false }))
      const region = await mountSuspended(RegionArea, { props: { area: 'top' }, route: false })

      wrappers.push(region)
      await vi.waitFor(() => expect(state.renderedBlocks).toEqual(block('one')))
      await useRouter().push('/region-two')
      await vi.waitFor(() => expect(state.layoutBlockCalls).toBeGreaterThan(1))
      await flushPromises()
      return region
    }

    it.each([
      ['its own blocks', () => ({ blocks: { top: block('two') } }), block('two')],
      ['no blocks', () => ({ blocks: {} }), []],
      ['an error', () => new Response('Unavailable', { status: 400 }), []],
    ])('keeps the blocks until the next page has %s', async (_name, response, expected) => {
      responses['/region-two'] = response
      const region = await mountAndNavigate()

      expect(region.find('.rendered-region').exists()).toBe(true)
      expect(state.renderedBlocks).toEqual(block('one'))

      release()
      await vi.waitFor(() => expect(region.find('.rendered-region').exists()).toBe(expected.length > 0))
      if (expected.length) await vi.waitFor(() => expect(state.renderedBlocks).toEqual(expected))
    })

    it('never keeps the blocks of another area', async () => {
      responses['/region-two'] = () => ({ blocks: { footer: block('footer') } })
      const region = await mountAndNavigate()

      await region.setProps({ area: 'footer' })
      expect(region.find('.rendered-region').exists()).toBe(false)
      release()
      await vi.waitFor(() => expect(state.renderedBlocks).toEqual(block('footer')))
    })

    it('loads the next page after a failed one instead of keeping its fallback', async () => {
      state.page.value = { blocks: { top: block('fallback') } }
      responses = {
        '/region-one': () => new Response('Unavailable', { status: 400 }),
        '/region-three': () => ({ blocks: { top: block('three') } }),
      }
      wrappers.push(await mountSuspended(RegionArea, { props: { area: 'top' }, route: false }))
      await vi.waitFor(() => expect(state.renderedBlocks).toEqual(block('fallback')))

      await useRouter().push('/region-three')
      await vi.waitFor(() => expect(state.renderedBlocks).toEqual(block('three')))
    })
  })

  it('dedupes concurrent layout block requests for the route', async () => {
    const MultipleRegions = defineComponent({
      components: { RegionArea },
      template: `
        <RegionArea area="top" />
        <RegionArea area="footer" />
      `,
    })

    wrappers.push(await mountSuspended(MultipleRegions))

    await vi.waitFor(() => expect(state.layoutBlockCalls).toBe(1))
  })
})
