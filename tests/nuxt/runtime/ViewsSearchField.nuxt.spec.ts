import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ViewsSearchField from '../../../layers/theme/app/components/Drupal/ViewsSearchField.vue'

describe('ViewsSearchField (Nuxt runtime)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('uses an accessible input without generating an unrelated form field id', async () => {
    const wrapper = await mountSuspended(ViewsSearchField, {
      props: {
        label: 'Category',
      },
    })

    const input = wrapper.get('input[type="search"]')

    expect(input.attributes('aria-label')).toBe('Category')
    expect(wrapper.find('label').exists()).toBe(false)
  })

  it('searches once typing pauses, and clears at once', async () => {
    const wrapper = await mountSuspended(ViewsSearchField, {
      props: { modelValue: 'old' },
    })
    const input = wrapper.get('input')

    vi.useFakeTimers()
    await input.setValue('mark')
    await input.setValue('market')
    vi.advanceTimersByTime(349)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    vi.advanceTimersByTime(1)
    expect(wrapper.emitted('update:modelValue')).toEqual([['market']])

    await input.setValue('markets')
    await input.setValue('')
    expect(wrapper.emitted('update:modelValue')).toEqual([['market'], ['']])
    vi.advanceTimersByTime(1000)
    expect(wrapper.emitted('update:modelValue')).toHaveLength(2)
  })

  it('drops a pending search when it unmounts', async () => {
    const wrapper = await mountSuspended(ViewsSearchField)

    vi.useFakeTimers()
    await wrapper.get('input').setValue('market')
    wrapper.unmount()
    vi.advanceTimersByTime(1000)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })
})
