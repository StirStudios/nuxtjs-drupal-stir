import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, nextTick } from 'vue'
import { UApp } from '#components'
import EditPanel from '../../../layers/editorial/app/components/Edit/Panel.vue'
import { useEditPanel } from '../../../layers/editorial/app/composables/useEditPanel'

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))

mockNuxtImport('usePageRefresh', () => () => refresh)

const link = 'https://cms.example.com/node/4/edit'

async function mountPanel() {
  useAppConfig().stirTheme.editPanel = true
  const wrapper = await mountSuspended(defineComponent({ render: () => h(UApp, null, { default: () => h(EditPanel) }) }), { attachTo: document.body })
  const panel = useEditPanel()

  expect(panel.open(link)).toBe(true)
  await nextTick()
  await nextTick()
  const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Drupal edit form"]')!

  const post = (data: unknown, origin = 'https://cms.example.com', source: unknown = frame.contentWindow) =>
    window.dispatchEvent(new MessageEvent('message', { data, origin, source: source as Window }))

  return { wrapper, panel, frame, post }
}

describe('the edit panel', () => {
  beforeEach(() => refresh.mockReset())
  afterEach(() => {
    useEditPanel().close()
    useAppConfig().stirTheme.editPanel = false
  })

  it('stays off unless the site turns it on', () => {
    expect(useEditPanel().open(link)).toBe(false)
  })

  it('loads Drupal\'s embedded form and closes and refreshes after a save', async () => {
    const { wrapper, panel, frame, post } = await mountPanel()

    expect(frame.getAttribute('src')).toBe(`${link}?stir_embed=1`)
    post({ type: 'stir:ready' })
    post({ type: 'stir:saved', url: '/' })
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    expect(panel.url.value).toBeNull()
    wrapper.unmount()
  })

  it('stays and refreshes when a block or menu save sends no page', async () => {
    const { wrapper, post } = await mountPanel()

    post({ type: 'stir:ready' })
    post({ type: 'stir:saved', entity: 'block_content:3', url: null })
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    wrapper.unmount()
  })

  it('ignores messages from anywhere but its own frame', async () => {
    const { wrapper, panel, post } = await mountPanel()

    post({ type: 'stir:saved', url: '/' }, 'https://evil.example.com')
    post({ type: 'stir:saved', url: '/' }, 'https://cms.example.com', window)
    await nextTick()
    expect(refresh).not.toHaveBeenCalled()
    expect(panel.url.value).toBe(link)
    wrapper.unmount()
  })

  it('opens the full page when the form never says it is ready', async () => {
    vi.useFakeTimers()
    const assign = vi.fn()

    vi.stubGlobal('location', { ...window.location, href: window.location.href, assign })
    try {
      const { wrapper, panel } = await mountPanel()

      vi.advanceTimersByTime(4100)
      expect(assign).toHaveBeenCalledWith(link)
      expect(panel.url.value).toBeNull()
      wrapper.unmount()
    }
    finally {
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  })
})
