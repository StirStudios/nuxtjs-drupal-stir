import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { clearNuxtData } from '#app'
import { flushPromises } from '@vue/test-utils'
import WorkspacePreviewBar from '../../../layers/theme/app/components/App/WorkspacePreviewBar.vue'
import editing from '../../../contracts/stir-tools/v1/fixtures/workspace-preview-editing.json'
import preview from '../../../contracts/stir-tools/v1/fixtures/workspace-preview-preview.json'

let state: unknown = { active: false }
let exits = 0
let exitFails = false

registerEndpoint('/api/workspace-preview', () => state)
registerEndpoint('/api/workspace-preview/exit', {
  method: 'POST',
  handler: () => {
    exits++
    if (exitFails) {
      throw new Error('upstream')
    }

    return { active: false }
  },
})

async function mountBar(next: unknown) {
  state = next
  clearNuxtData('stir-workspace-preview')

  return mountSuspended(WorkspacePreviewBar)
}

describe('WorkspacePreviewBar', () => {
  afterEach(() => {
    exits = 0
    exitFails = false
    vi.unstubAllGlobals()
  })

  it('renders nothing on Live', async () => {
    const wrapper = await mountBar({ active: false })

    expect(wrapper.find('aside').exists()).toBe(false)
  })

  it('tells a review-link visitor they are previewing, and when it goes live', async () => {
    const wrapper = await mountBar(preview)
    const bar = wrapper.get('aside[aria-label="Upcoming update"]')

    expect(bar.text()).toContain('You\'re previewing an upcoming update: December release. This is not the live site.')
    expect(bar.text()).toContain('Goes live')
    expect(bar.get('button').text()).toBe('View live site')
  })

  it('tells an editor their changes are not live', async () => {
    const wrapper = await mountBar(editing)
    const bar = wrapper.get('aside')

    expect(bar.text()).toContain('You\'re editing the upcoming update December release. Changes you make here are not live.')
    expect(bar.text()).toContain('Not scheduled yet.')
    expect(bar.get('button').text()).toBe('Switch to Live')
  })

  it('returns to Live and reloads', async () => {
    const reload = vi.fn()

    vi.stubGlobal('location', { ...window.location, reload })
    const wrapper = await mountBar(preview)

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(exits).toBe(1)
    expect(reload).toHaveBeenCalled()
  })

  it('says so when it cannot return to Live', async () => {
    exitFails = true
    const wrapper = await mountBar(editing)

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Couldn\'t return to the live site.')
  })
})
