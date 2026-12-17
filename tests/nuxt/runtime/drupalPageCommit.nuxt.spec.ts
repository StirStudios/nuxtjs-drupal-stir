// @vitest-environment nuxt
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { clearError, clearNuxtData, effectScope, showError, useNuxtApp, useRouter, useState } from '#imports'
import { useDrupalPage } from '../../../layers/theme/app/composables/useDrupalPage'

// The test app moves the shared route with the router. Nuxt waits until the
// destination is on screen, which navigation.e2e.spec.ts covers.

// Answers the layout middleware's request, then holds the page's own.
function gatedPage(path: string, page: object) {
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const asked = vi.fn()

  registerEndpoint(`/api/drupal-ce${path}`, async () => {
    asked()
    if (asked.mock.calls.length > 1) await gate
    return { content: {}, ...page }
  })

  return { asked, release }
}

describe('current Drupal page', () => {
  beforeEach(async () => {
    const nuxtApp = useNuxtApp()

    registerEndpoint('/api/drupal-ce/destination', () => ({ title: 'Destination page', content: {} }))
    await clearError()
    clearNuxtData()
    nuxtApp.payload.data['page:/origin'] = { title: 'Origin page', content: {} }
    await useRouter().push('/origin')
    useState<string>('stir-page-current-key').value = 'page:/origin'
  })

  it('changes with the shared route', async () => {
    const nuxtApp = useNuxtApp()
    const currentPage = useDrupalPage().getPage()

    nuxtApp.payload.data['page:/cached'] = { title: 'Cached page', content: {} }
    expect(currentPage.value.title).toBe('Origin page')
    await useRouter().push('/cached')
    expect(currentPage.value.title).toBe('Cached page')
  })

  it('keeps following after the component that asked first is gone', async () => {
    const scope = effectScope()

    Reflect.deleteProperty(useNuxtApp(), '_stirPageFollowsRoute')
    scope.run(() => useDrupalPage().getPage())
    scope.stop()
    const { fetchPage, getPage } = useDrupalPage()

    await useRouter().push('/destination')
    await fetchPage('/destination')
    expect(getPage().value.title).toBe('Destination page')
  })

  it('keeps the last Drupal page on routes Drupal does not render', async () => {
    const currentPage = useDrupalPage().getPage()

    await useRouter().push('/nuxt-only')
    expect(currentPage.value.title).toBe('Origin page')
  })

  it('shows a page whose data arrives after the route', async () => {
    const { fetchPage, getPage } = useDrupalPage()
    const currentPage = getPage()

    await useRouter().push('/destination')
    expect(currentPage.value.title).toBe('Origin page')
    await fetchPage('/destination')
    expect(currentPage.value.title).toBe('Destination page')
  })

  it('never shows a slower page the visitor has left behind', async () => {
    const slow = gatedPage('/slow-page', { title: 'Slow page' })
    const { fetchPage, getPage } = useDrupalPage()
    const currentPage = getPage()

    await useRouter().push('/slow-page')
    const pending = fetchPage('/slow-page')

    await vi.waitFor(() => expect(slow.asked).toHaveBeenCalledTimes(2))
    await useRouter().push('/destination')
    await fetchPage('/destination')
    slow.release()
    await pending
    expect(currentPage.value.title).toBe('Destination page')
  })

  it('files a page fetched in middleware under the page being opened', async () => {
    const { fetchPage, getPage } = useDrupalPage()
    const currentPage = getPage()
    let duringMiddleware = ''
    const removeGuard = useRouter().beforeEach(async (to) => {
      if (to.path !== '/destination') return
      await fetchPage('/destination')
      duringMiddleware = currentPage.value.title ?? ''
    })

    try {
      await useRouter().push('/destination')
    } finally {
      removeGuard()
    }
    expect(duringMiddleware).toBe('Origin page')
    expect(currentPage.value.title).toBe('Destination page')
  })

  it('keeps the page when a guard aborts the navigation', async () => {
    const currentPage = useDrupalPage().getPage()
    const removeGuard = useRouter().beforeEach(to => to.path === '/destination' ? false : undefined)

    try {
      await useRouter().push('/destination')
    } finally {
      removeGuard()
    }
    expect(currentPage.value.title).toBe('Origin page')
  })

  it('never shows a redirect', async () => {
    const currentPage = useDrupalPage().getPage()

    useNuxtApp().payload.data['page:/moved'] = { redirect: { url: '/destination', statusCode: 302 } }
    await useRouter().push('/moved')
    expect(currentPage.value.title).toBe('Origin page')
  })

  it('drops the messages of a page that answers after an error', async () => {
    const late = gatedPage('/late-page', { messages: { error: ['Late message'] } })
    const { fetchPage, getMessages } = useDrupalPage()

    await useRouter().push('/late-page')
    const pending = fetchPage('/late-page')

    await vi.waitFor(() => expect(late.asked).toHaveBeenCalledTimes(2))
    showError({ statusCode: 500, statusMessage: 'Navigation failed' })
    late.release()
    await pending
    expect(getMessages().value).toEqual([])
    await clearError()
  })

  it('keeps the page through a hash change', async () => {
    const { fetchPage, getPage } = useDrupalPage()
    const currentPage = getPage()

    await useRouter().push('/destination')
    await fetchPage('/destination')
    await useRouter().push('/destination#section')
    expect(currentPage.value.title).toBe('Destination page')
  })
})
