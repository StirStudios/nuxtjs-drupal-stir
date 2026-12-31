import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import EditMedia from '../../../layers/editorial/app/components/Edit/Media.vue'
import EditMediaLibrary from '../../../layers/editorial/app/components/Edit/MediaLibrary.vue'
import type { MediaEditBundle, MediaEditTarget, MediaLibraryItem } from '../../../layers/theme/app/types'

const bundle: MediaEditBundle = { id: 'image', label: 'Image', kind: 'image', upload: true, extensions: 'jpg png', maxBytes: 1024, altRequired: true }
const videoBundle: MediaEditBundle = { id: 'remote_video', label: 'Remote video', kind: 'video', upload: false, extensions: '', maxBytes: 0, altRequired: false }
const video = (mid: number): MediaLibraryItem => ({ mid, bundle: 'remote_video', name: `Video ${mid}`, thumb: `/t/${mid}.jpg` })
const image = (mid: number, alt = `Alt ${mid}`): MediaLibraryItem =>
  ({ mid, bundle: 'image', name: `Image ${mid}`, thumb: `/t/${mid}.jpg`, alt })
const action = {
  key: 'media' as const,
  tooltip: 'Change images',
  ariaLabel: 'Change the images in this block',
  icon: 'i-lucide-images',
  variant: 'soft' as const,
  buttonClass: '',
}
const stubs = { UTooltip: { template: '<div><slot /></div>' }, UModal: true }

interface PanelVm {
  load: () => Promise<void>
  pick: (item: MediaLibraryItem, altSuggested: boolean) => void
  remove: (mid: number) => void
  move: (index: number, by: -1 | 1) => void
  save: () => Promise<void>
  items: MediaLibraryItem[]
  dirty: boolean
  error: string
  missingAlt: MediaLibraryItem | undefined
  select: (item: MediaLibraryItem) => Promise<void>
  selected: MediaLibraryItem | undefined
}

let field = 0

// Each test gets its own field path, so endpoints never leak between tests.
async function mountPanel(cardinality: number, items: MediaLibraryItem[], post?: (body: unknown) => unknown, limit?: number, minimum?: number, bundles = [bundle]) {
  field += 1
  const target: MediaEditTarget = {
    entityType: 'paragraph', entityId: '7', fieldName: `field_media_${field}`, cardinality, bundles,
    ...(limit ? { limit } : {}),
    ...(minimum ? { minimum } : {}),
  }
  const path = `/api/entity-media/paragraph/7/field_media_${field}`
  const posted: unknown[] = []

  registerEndpoint(path, { method: 'GET', handler: () => ({ ok: true, revisionId: 40, cardinality, items }) })
  registerEndpoint(path, {
    method: 'POST',
    handler: async (event) => {
      const { readBody } = await import('h3')
      const body = await readBody(event)

      posted.push(body)
      return post ? post(body) : { ok: true, revisionId: 41, items }
    },
  })

  const wrapper = await mountSuspended(EditMedia, { global: { stubs }, props: { action, target } })
  const vm = wrapper.vm as unknown as PanelVm

  await vm.load()

  return { vm, posted }
}

describe('Media edit panel', () => {
  it('replaces the image in a single-image field and posts the revision it read', async () => {
    const { vm, posted } = await mountPanel(1, [image(1)])

    vm.pick(image(2), false)
    expect(vm.items.map(item => item.mid)).toEqual([2])
    await vm.save()

    expect(posted).toEqual([{ items: [{ mid: 2, alt: 'Alt 2' }], revisionId: 40 }])
  })

  it('never cuts a field that holds more than its limit, and only blocks adding', async () => {
    const { vm, posted } = await mountPanel(-1, [image(1), image(2), image(3)], undefined, 1)

    vm.pick(image(4), false)
    expect(vm.items.map(item => item.mid)).toEqual([1, 2, 3])

    vm.remove(2)
    await vm.save()
    expect(posted).toEqual([{ items: [{ mid: 1 }, { mid: 3 }], revisionId: 40 }])
  })

  it('removes no image below the minimum, but still adds', async () => {
    const { vm } = await mountPanel(-1, [image(1), image(2)], undefined, undefined, 2)

    vm.remove(1)
    vm.pick(image(2), false)
    expect(vm.items.map(item => item.mid)).toEqual([1, 2])

    vm.pick(image(3), false)
    vm.remove(1)
    expect(vm.items.map(item => item.mid)).toEqual([2, 3])
  })

  it('saves images in the order the editor sets', async () => {
    const { vm, posted } = await mountPanel(-1, [image(1), image(2), image(3)])

    vm.move(2, -1)
    vm.move(0, 1)
    await vm.save()

    expect(posted).toEqual([{ items: [{ mid: 3 }, { mid: 1 }, { mid: 2 }], revisionId: 40 }])
  })

  it('swaps the image of a one-image Hero on each pick', async () => {
    const { vm } = await mountPanel(-1, [image(1)], undefined, 1)

    vm.pick(image(2), false)

    expect(vm.items.map(item => item.mid)).toEqual([2])
  })

  it('adds no more images than the field takes', async () => {
    const { vm } = await mountPanel(2, [image(1)])

    vm.pick(image(2), false)
    vm.pick(image(3), false)

    expect(vm.items.map(item => item.mid)).toEqual([1, 2])
  })

  it('edits the alt text of the image picked in the grid, first the one Save waits on', async () => {
    const { vm } = await mountPanel(-1, [image(1), image(2)])

    expect(vm.selected?.mid).toBe(1)
    vm.pick(image(3, ''), false)
    expect(vm.selected?.mid).toBe(3)

    await vm.select(vm.items[1]!)
    expect(vm.selected?.mid).toBe(2)
    vm.remove(2)
    expect(vm.selected?.mid).toBe(3)
  })

  it('asks for alt text on an added image but not on an old one without it', async () => {
    const { vm, posted } = await mountPanel(-1, [image(1, '')])

    expect(vm.missingAlt).toBeUndefined()
    vm.pick(image(2, ''), false)
    expect(vm.missingAlt?.mid).toBe(2)
    await vm.save()
    expect(posted).toEqual([])

    vm.items[1]!.alt = 'A new image'
    await vm.save()
    expect(posted).toEqual([{ items: [{ mid: 1 }, { mid: 2, alt: 'A new image' }], revisionId: 40 }])
  })

  it('keeps the editor\'s changes and shows Drupal\'s message when the block changed meanwhile', async () => {
    const { createError } = await import('h3')
    const { vm } = await mountPanel(-1, [image(1)], () => {
      throw createError({ statusCode: 409, statusMessage: 'This content has changed. Reload before trying again.' })
    })

    vm.remove(1)
    await vm.save()

    expect(vm.error).toBe('This content has changed. Reload before trying again.')
    expect(vm.items).toEqual([])
    expect(vm.dirty).toBe(true)
  })
})

describe('Video edit panel', () => {
  // UModal is stubbed elsewhere; here its slots render, so the layout shows.
  const modalStub = { UModal: { template: '<div><slot name="body" /><slot name="footer" /></div>' } }

  async function mountOne(items: MediaLibraryItem[], bundles: MediaEditTarget['bundles']) {
    field += 1
    const target: MediaEditTarget = { entityType: 'node', entityId: '9', fieldName: `field_one_${field}`, cardinality: 1, bundles }

    registerEndpoint(`/api/entity-media/node/9/field_one_${field}`, { method: 'GET', handler: () => ({ ok: true, revisionId: 1, items }) })
    const wrapper = await mountSuspended(EditMedia, { global: { stubs: { ...stubs, ...modalStub } }, props: { action, target } })

    await (wrapper.vm as unknown as PanelVm).load()
    await nextTick()
    return wrapper
  }

  it('shows a one-video field\'s video on the page, with nothing to describe by Save', async () => {
    const wrapper = await mountOne([video(1)], [videoBundle])

    expect(wrapper.find('[aria-label="Edit Video 1 in Drupal (opens in a new tab)"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Alt text')
    wrapper.unmount()
  })

  it('shows a one-image field\'s image on the page and only its alt text by Save', async () => {
    const wrapper = await mountOne([image(1)], [bundle])

    expect(wrapper.find('[aria-label="Edit Image 1 in Drupal (opens in a new tab)"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Alt text for Image 1')
    wrapper.unmount()
  })

  it('swaps a video without asking for alt text', async () => {
    const { vm, posted } = await mountPanel(1, [video(1)], undefined, undefined, undefined, [videoBundle])

    vm.pick(video(2), false)
    expect(vm.missingAlt).toBeUndefined()
    await vm.save()

    expect(posted).toEqual([{ items: [{ mid: 2 }], revisionId: 40 }])
  })

  it('still asks for alt text on an image added to a field that also takes videos', async () => {
    const { vm } = await mountPanel(-1, [video(1)], undefined, undefined, undefined, [bundle, videoBundle])

    vm.pick(image(2, ''), false)

    expect(vm.missingAlt?.mid).toBe(2)
  })
})

describe('Media library picker', () => {
  interface LibraryVm {
    upload: (files: File[]) => Promise<void>
    pick: (item: MediaLibraryItem) => void
    duplicate: MediaLibraryItem | null
    error: string
  }

  registerEndpoint('/api/media/library', { method: 'GET', handler: () => ({ items: [image(1)], next: null }) })

  const mountLibrary = (props: { full?: boolean } = {}) =>
    mountSuspended(EditMediaLibrary, { props: { bundle, chosen: [], ...props } })

  it('refuses wrong and oversized files before sending them', async () => {
    let uploads = 0

    registerEndpoint('/api/media/upload/image', { method: 'POST', handler: () => { uploads += 1; return {} } })
    const vm = (await mountLibrary()).vm as unknown as LibraryVm

    await vm.upload([new File(['x'], 'drawing.svg')])
    expect(vm.error).toMatch('not an allowed file type')
    await vm.upload([new File([new Uint8Array(2048)], 'big.png')])
    expect(vm.error).toMatch('larger than 1 KB')

    expect(uploads).toBe(0)
  })

  const dragEvent = (type: string, files: File[] = []) => {
    const event = new Event(type, { bubbles: true, cancelable: true })

    Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files } })
    return event
  }

  it('uploads a file dropped anywhere in the window, ignores drops outside it, and never sticks highlighted', async () => {
    let uploads = 0

    registerEndpoint('/api/media/upload/image', {
      method: 'POST',
      handler: () => {
        uploads += 1
        return { ok: true, item: image(5, ''), altSource: 'none' }
      },
    })
    const dialog = document.createElement('div')
    const title = document.createElement('h2')

    dialog.setAttribute('role', 'dialog')
    dialog.append(title)
    document.body.append(dialog)
    const wrapper = await mountSuspended(EditMediaLibrary, { attachTo: dialog, props: { bundle, chosen: [] } })
    const settle = () => new Promise(resolve => setTimeout(resolve, 20))

    // Into the window, across a thumbnail and out again: the highlight clears.
    document.body.dispatchEvent(dragEvent('dragenter'))
    title.dispatchEvent(dragEvent('dragenter'))
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Drop to upload')
    title.dispatchEvent(dragEvent('dragleave'))
    document.body.dispatchEvent(dragEvent('dragleave'))
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).not.toContain('Drop to upload')

    // On the overlay: the browser is stopped and nothing uploads.
    const outside = dragEvent('drop', [new File(['x'], 'beach.jpg')])

    document.body.dispatchEvent(outside)
    await settle()
    expect(outside.defaultPrevented).toBe(true)
    expect(uploads).toBe(0)

    // On the window's title, outside the library itself: it uploads.
    title.dispatchEvent(dragEvent('drop', [new File(['x'], 'beach.jpg')]))
    await settle()
    expect(uploads).toBe(1)
    expect(wrapper.emitted('pick')?.[0]).toEqual([image(5, ''), false])

    wrapper.unmount()
    dialog.remove()
  })

  it('offers the stored image instead of uploading a duplicate', async () => {
    const { createError } = await import('h3')

    registerEndpoint('/api/media/upload/image', {
      method: 'POST',
      handler: () => {
        throw createError({ statusCode: 409, statusMessage: 'Already in the library.', data: { duplicate: true, item: image(9) } })
      },
    })
    const wrapper = await mountLibrary()
    const vm = wrapper.vm as unknown as LibraryVm

    await vm.upload([new File(['x'], 'copy.jpg')])
    expect(vm.duplicate?.mid).toBe(9)
    expect(wrapper.emitted('pick')).toBeUndefined()

    vm.pick(vm.duplicate!)
    expect(wrapper.emitted('pick')?.[0]).toEqual([image(9), false])
  })

  it('labels each image\'s orientation and missing alt text, and filters by orientation', async () => {
    const queries: Record<string, unknown>[] = []

    registerEndpoint('/api/media/library', {
      method: 'GET',
      handler: async (event) => {
        const { getQuery } = await import('h3')

        queries.push(getQuery(event))
        return { items: [{ ...image(4, ''), orientation: 'portrait' }], next: null }
      },
    })
    const wrapper = await mountLibrary()

    await new Promise(resolve => setTimeout(resolve, 300))
    expect(wrapper.text()).toContain('Portrait')
    expect(wrapper.text()).toContain('No alt text')

    ;(wrapper.vm as unknown as { orientation: string }).orientation = 'square'
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(queries.at(-1)).toMatchObject({ bundle: 'image', orientation: 'square' })
  })

  it('offers videos to choose, with no upload area or orientation filter', async () => {
    const wrapper = await mountSuspended(EditMediaLibrary, { props: { bundle: videoBundle, chosen: [] } })
    const text = wrapper.text()

    expect(text).not.toContain('Choose files')
    expect(wrapper.find('input[type="file"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Image orientation"]').exists()).toBe(false)
    expect(text).toContain('Media library')
    wrapper.unmount()
  })

  it('picks nothing new once the field is full', async () => {
    const wrapper = await mountLibrary({ full: true })

    ;(wrapper.vm as unknown as LibraryVm).pick(image(1))

    expect(wrapper.emitted('pick')).toBeUndefined()
  })
})
