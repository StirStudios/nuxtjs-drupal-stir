import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { computed } from 'vue'
import AuthCard from '../../../layers/auth/app/components/Auth/AuthCard.vue'
import { authLayoutContextKey } from '../../../layers/auth/app/utils/authLayout'

const image = '/fixture.jpg'
const layouts = [
  ['a plain card', { layout: 'center' }, 0],
  ['a card with the image first', { layout: 'card-split', image }, 1],
  ['a card with the image last', { layout: 'card-split', image, imagePosition: 'right' }, 1],
  ['a page split', { layout: 'page-split', image }, 0],
] as const

const render = (layout: (typeof layouts)[number][1], onError = vi.fn()) => mountSuspended(AuthCard, {
  props: {
    title: 'Sign in',
    description: 'Welcome back',
    fields: [{ name: 'identifier', type: 'text', label: 'Email', required: true }],
    validate: () => [{ name: 'identifier', message: 'Required' }],
    onError,
  },
  slots: {
    'password-hint': () => 'Forgot password?',
    'validation': () => 'Security check',
    'footer': () => 'Create an account',
  },
  global: { provide: { [authLayoutContextKey as symbol]: computed(() => layout) } },
})

describe('auth card', () => {
  it.each(layouts)('renders one working form in %s', async (_name, layout, images) => {
    const onError = vi.fn()
    const card = await render(layout, onError)

    expect(card.findAll('form')).toHaveLength(1)
    expect(card.findAll('h1').map(heading => heading.text())).toEqual(['Sign in'])
    expect(card.findAll('[style*="fixture.jpg"]')).toHaveLength(images)
    expect(card.text()).toContain('Security check')
    expect(card.text()).toContain('Create an account')

    await card.get('form').trigger('submit')
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce())
    card.unmount()
  })
})
