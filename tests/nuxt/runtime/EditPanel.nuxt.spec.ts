import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, nextTick } from 'vue'
import { UApp } from '#components'
import EditPanel from '../../../layers/editorial/app/components/Edit/Panel.vue'
import { editPanelFrameUrl, useEditPanel } from '../../../layers/editorial/app/composables/useEditPanel'

import ready from '../../../contracts/stir-tools/v1/fixtures/embedded-form-ready.json'
import saved from '../../../contracts/stir-tools/v1/fixtures/embedded-form-saved.json'
import savedMenu from '../../../contracts/stir-tools/v1/fixtures/embedded-form-saved-menu.json'

const { refresh, navigate } = vi.hoisted(() => ({ refresh: vi.fn(), navigate: vi.fn() }))

mockNuxtImport('usePageRefresh', () => () => refresh)
mockNuxtImport('navigateTo', () => navigate)

const link = 'https://cms.example.com/block/4'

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
  beforeEach(() => {
    refresh.mockReset()
    navigate.mockReset()
  })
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
    post(ready)
    post({ type: 'stir:saved', url: '/' })
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    expect(panel.url.value).toBeNull()
    wrapper.unmount()
  })

  it('stays and refreshes when a block or menu save sends no page', async () => {
    const { wrapper, post } = await mountPanel()

    post(ready)
    post(savedMenu)
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    wrapper.unmount()
  })

  it('follows a page to its new address after a save', async () => {
    const { wrapper, post } = await mountPanel()

    post(ready)
    post(saved)
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/about-us', { replace: true }))
    expect(refresh).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('returns focus to the redrawn tab when a save replaces the section', async () => {
    const tab = () => {
      const controls = document.createElement('div')
      const button = document.createElement('button')

      controls.dataset.adminUiControls = ''
      button.dataset.editTo = link
      controls.append(button)
      document.body.append(controls)

      return { controls, button }
    }
    const old = tab()

    old.button.focus()
    let redrawn: ReturnType<typeof tab> | undefined

    refresh.mockImplementation(async () => {
      old.controls.remove()
      redrawn = tab()
    })
    const { wrapper, post } = await mountPanel()

    post(ready)
    post({ type: 'stir:saved', entity: 'paragraph:5', url: null })
    await vi.waitFor(() => expect(document.activeElement).toBe(redrawn?.button))
    redrawn?.controls.remove()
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

  it('offers the full page soon after a frame loads without ready, and still shows it if it arrives', async () => {
    vi.useFakeTimers()
    try {
      const { wrapper, panel, post } = await mountPanel()

      vi.advanceTimersByTime(3000)
      await nextTick()
      expect(document.body.textContent).not.toContain('Open the full page')

      // Loaded without ready (refused, signed out): the offer follows soon.
      document.querySelector('iframe')!.dispatchEvent(new Event('load'))
      vi.advanceTimersByTime(1100)
      await nextTick()
      const offer = [...document.querySelectorAll('a')].find(a => a.textContent?.includes('Open the full page'))

      expect(offer?.getAttribute('href')).toBe(link)
      expect(panel.url.value).toBe(link)

      post(ready)
      await nextTick()
      expect(document.body.textContent).not.toContain('Open the full page')
      wrapper.unmount()
    }
    finally {
      vi.useRealTimers()
    }
  })

  it('offers the full page at the upper limit when the frame never loads', async () => {
    vi.useFakeTimers()
    try {
      const { wrapper } = await mountPanel()

      vi.advanceTimersByTime(15100)
      await nextTick()
      expect(document.body.textContent).toContain('Open the full page')
      wrapper.unmount()
    }
    finally {
      vi.useRealTimers()
    }
  })

  it('drops trusted_destination, so a save reaches Drupal\'s saved page', () => {
    const url = new URL(editPanelFrameUrl('https://cms.example.com/block/3?destination=/about&trusted_destination=https%3A%2F%2Fwww.example.com%2Fabout'))

    expect(url.searchParams.has('trusted_destination')).toBe(false)
    expect(url.searchParams.get('destination')).toBe('/about')
    expect(url.searchParams.get('stir_embed')).toBe('1')
  })

  it('leaves a node\'s edit form to full Drupal', () => {
    useAppConfig().stirTheme.editPanel = true
    const panel = useEditPanel()

    expect(panel.open('https://cms.example.com/node/12/edit?destination=/about')).toBe(false)
    expect(panel.url.value).toBeNull()
  })
})
