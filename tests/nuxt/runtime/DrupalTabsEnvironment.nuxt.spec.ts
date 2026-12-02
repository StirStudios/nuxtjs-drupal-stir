// @vitest-environment nuxt
import { describe, expect, it } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { useNuxtApp, useRuntimeConfig, useState } from '#imports'
import DrupalTabs from '../../../layers/editorial/app/components/Drupal/Tabs.vue'

describe('Drupal/Tabs environment mark', () => {
  it.each([
    ['development', 'Development'],
    ['local', 'Local'],
    ['production', null],
  ])('on %s shows %s', async (environment, label) => {
    registerEndpoint('/api/menu/api/menu_items/account', () => [])
    useNuxtApp().payload.data['page-environment-badge'] = {
      title: 'Editor page',
      content: {},
      current_user: { id: 9, name: 'Editor', authenticated: true, capabilities: { editorialUi: true } },
    }
    useState<string>('stir-page-current-key').value = 'page-environment-badge'
    useRuntimeConfig().public.environment = environment

    const bar = await mountSuspended(DrupalTabs)

    // Without a dashboard link the account item leads the bar and carries it.
    const marked = bar.find('[aria-label="Editor (' + label + ')"]')

    if (label) {
      expect(marked.exists()).toBe(true)
      expect(marked.find('.admin-ui-env-icon').exists()).toBe(true)
    }
    else {
      expect(bar.find('.admin-ui-env-icon').exists()).toBe(false)
      expect(bar.find('[aria-label^="Editor ("]').exists()).toBe(false)
    }
    bar.unmount()
  })
})
