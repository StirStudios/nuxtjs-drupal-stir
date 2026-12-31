import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import { UApp } from '#components'

describe('the toaster', () => {
  it('sits above the workspace preview bar at the bottom of the screen', async () => {
    const wrapper = await mountSuspended(defineComponent({ render: () => h(UApp, null, { default: () => h('p', 'Page') }) }), { attachTo: document.body })

    useToast().add({ title: 'Saved' })
    await nextTick()
    await nextTick()

    const viewport = document.body.querySelector<HTMLElement>('[data-slot="viewport"]')!

    expect(viewport.className).toContain('bottom-[calc(1rem+var(--stir-preview-bar-height,0px))]')
    expect(viewport.classList.contains('bottom-4')).toBe(false)
    wrapper.unmount()
  })
})
