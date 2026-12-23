// @vitest-environment nuxt
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { useNuxtApp, useRuntimeConfig, useState } from '#imports'
import { mountDrupalTabs } from './mountDrupalTabs'

const sections = [
  { title: 'Dashboard', url: '/admin/dashboard', description: '', children: [] },
  {
    title: 'Content',
    url: '/admin/content',
    description: '',
    children: [{ title: 'Add content', url: '/node/add', description: '' }],
  },
]

// Each bar gets its own account: the menu is kept per account.
let accountId = 100

const mountBar = async (pageKey: string, capabilities: Record<string, boolean>) => {
  registerEndpoint('/api/menu/api/menu_items/account', () => [])
  useNuxtApp().payload.data[pageKey] = {
    title: 'Editor page',
    content: {},
    current_user: {
      id: ++accountId,
      name: 'Editor',
      authenticated: true,
      capabilities,
      admin_dashboard_url: '/admin/dashboard',
    },
  }
  useState<string>('stir-page-current-key').value = pageKey

  return mountDrupalTabs()
}

const drupalCms = (bar: Awaited<ReturnType<typeof mountBar>>) =>
  bar.findAll('a, button').find(item => item.text().includes('Drupal CMS'))

describe('Drupal/Tabs administration menu', () => {
  it('keeps Drupal CMS a dashboard link for editors without the menu', async () => {
    const requests = vi.fn(() => ({ sections }))

    registerEndpoint('/api/admin-menu', requests)

    const bar = await mountBar('page-admin-menu-editor', { editorialUi: true })
    const item = drupalCms(bar)

    expect(item?.element.tagName).toBe('A')
    expect(item?.attributes('href')).toContain('/admin/dashboard')
    expect(requests).not.toHaveBeenCalled()
    bar.unmount()
  })

  it('opens Drupal\'s sections from Drupal CMS', async () => {
    const requests = vi.fn(() => ({ sections }))

    registerEndpoint('/api/admin-menu', requests)

    const bar = await mountBar('page-admin-menu-admin', { editorialUi: true, adminMenu: true })
    const item = drupalCms(bar)

    expect(item?.element.tagName).toBe('BUTTON')

    await item?.trigger('click')

    await vi.waitFor(() => {
      const panel = document.body.querySelector('[role="dialog"]')

      expect(panel?.getAttribute('aria-describedby')).toBeTruthy()
      const title = panel?.querySelector('h2')
      const titleText = title?.textContent?.replace(/\s+/g, ' ').trim()

      // Outside production the title names the environment beside a red icon.
      expect(titleText).toMatch(/^Drupal CMS( \(\w+\))?$/)
      expect(!!title?.querySelector('.admin-ui-env-icon')).toBe(titleText !== 'Drupal CMS')
      expect(panel?.textContent).toContain('Dashboard')
      expect(panel?.textContent).toContain('Content')
    })
    expect(requests).toHaveBeenCalledTimes(1)

    const dashboard = [...document.body.querySelectorAll('[role="dialog"] a')]
      .find(link => link.textContent?.includes('Dashboard'))

    // Each link goes through the bar's own Drupal link handling.
    expect(dashboard?.getAttribute('href')).toContain('/admin/dashboard')
    bar.unmount()
  })

  const helpButton = () => document.body.querySelector<HTMLAnchorElement>('.admin-ui-help-button')

  it('offers the help form for this page in a new tab when Drupal lists it', async () => {
    const drupalCe = useRuntimeConfig().public.drupalCe as { drupalBaseUrl: string }
    const previous = drupalCe.drupalBaseUrl

    onTestFinished(() => {
      drupalCe.drupalBaseUrl = previous
    })
    drupalCe.drupalBaseUrl = 'https://cms.example.com'
    registerEndpoint('/api/admin-menu', () => ({
      sections: [...sections, { title: 'Get help', url: '/admin/get-help', description: '', children: [] }],
    }))
    const bar = await mountBar('page-admin-menu-help', { editorialUi: true, adminMenu: true })
    const button = await vi.waitFor(() => {
      expect(helpButton()).not.toBeNull()
      return helpButton()!
    })
    const url = new URL(button.href)

    expect(url.origin + url.pathname).toBe('https://cms.example.com/admin/get-help')
    expect(url.searchParams.get('trusted_destination')).toMatch(/^https?:\/\//)
    expect(button.target).toBe('_blank')
    expect(button.getAttribute('aria-label')).toContain('Get help')

    // An open dialog listens on the document for presses outside it.
    const pressed = vi.fn()

    document.addEventListener('pointerdown', pressed)
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    document.removeEventListener('pointerdown', pressed)
    expect(pressed).not.toHaveBeenCalled()
    bar.unmount()
    expect(helpButton()).toBeNull()
  })

  it('shows no help button when Drupal does not list the form', async () => {
    const requests = vi.fn(() => ({ sections }))

    registerEndpoint('/api/admin-menu', requests)
    const bar = await mountBar('page-admin-menu-no-help', { editorialUi: true, adminMenu: true })

    await vi.waitFor(() => expect(requests).toHaveBeenCalled())
    await drupalCms(bar)?.trigger('click')
    await vi.waitFor(() => expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('Dashboard'))
    expect(helpButton()).toBeNull()
    bar.unmount()
  })

  const openPanel = async (pageKey: string, create?: unknown) => {
    registerEndpoint('/api/admin-menu', () => ({ sections, ...(create ? { create } : {}) }))
    const bar = await mountBar(pageKey, { editorialUi: true, adminMenu: true })

    await drupalCms(bar)?.trigger('click')
    const panel = await vi.waitFor(() => {
      const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]')

      expect(dialog?.textContent).toContain('Dashboard')
      return dialog!
    })
    const control = (label: string) =>
      [...panel.querySelectorAll<HTMLElement>('nav a, nav button')].find(item => item.textContent?.trim() === label)

    return { bar, panel, control }
  }

  it('puts Create first, with content types directly under it and the rest as groups', async () => {
    const { bar, panel, control } = await openPanel('page-admin-menu-create', [
      { id: 'node', title: 'Content', links: [{ title: 'Page', url: '/node/add/page' }] },
      { id: 'media', title: 'Media', links: [{ title: 'Image', url: '/media/add/image' }] },
    ])

    expect(panel.querySelector('nav a, nav button')?.textContent?.trim()).toBe('Create')
    // Native buttons that say whether they are open, so they work by keyboard
    // and are announced.
    expect(control('Create')?.tagName).toBe('BUTTON')
    expect(control('Create')?.getAttribute('aria-expanded')).toBe('false')

    control('Create')!.click()
    await vi.waitFor(() => expect(control('Page')?.getAttribute('href')).toContain('/node/add/page'))
    expect(control('Media')?.tagName).toBe('BUTTON')
    expect(control('Image')).toBeUndefined()

    control('Media')!.click()
    await vi.waitFor(() => expect(control('Image')?.getAttribute('href')).toContain('/media/add/image'))
    // Opening the inner group leaves its parent open.
    expect(control('Create')?.getAttribute('aria-expanded')).toBe('true')
    expect(control('Media')?.getAttribute('aria-expanded')).toBe('true')
    bar.unmount()
  })

  it.each([
    ['missing', undefined],
    ['empty', []],
  ])('shows no Create when the list is %s', async (name, create) => {
    const { bar, control } = await openPanel(`page-admin-menu-create-${name}`, create)

    expect(control('Create')).toBeUndefined()
    expect(control('Dashboard')).toBeDefined()
    bar.unmount()
  })
})
