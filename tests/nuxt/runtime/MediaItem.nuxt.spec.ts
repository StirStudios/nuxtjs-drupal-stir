import type { SlotsToolkit } from '../../../layers/theme/app/composables/useSlotsToolkit'
import { defineComponent, h, nextTick } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { provideRevealMotionScope } from '../../../layers/theme/app/composables/useRevealMotionScope'
import MediaItem from '../../../layers/theme/app/components/global/Media/Item.vue'

describe('MediaItem (Nuxt runtime)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('hides titles by default and preserves alt text when a title is enabled', async () => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 0,
        node: h('div'),
        tk: { propsOf: () => ({ type: 'image', src: '/photo.webp', title: 'Public title', alt: 'Image description' }) } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    expect(wrapper.find('figcaption').exists()).toBe(false)
    await wrapper.setProps({ titleDisplay: 'below' })
    expect(wrapper.get('figcaption').text()).toBe('Public title')
    expect(wrapper.get('img').attributes('alt')).toBe('Image description')
    await wrapper.setProps({ titleDisplay: 'over' })
    expect(wrapper.get('figcaption').classes()).toContain('media-item-title--over')
    await wrapper.setProps({ titleDisplay: 'hidden' })
    expect(wrapper.find('figure').exists()).toBe(false)
    wrapper.unmount()
  })

  it.each([
    [0, true, 'eager', 'high'],
    [1, true, 'eager', 'auto'],
    [0, false, 'lazy', undefined],
  ])('loads item %i with lead=%s as %s', async (index, lead, loading, priority) => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index,
        lead,
        deferLoad: true,
        node: h('div'),
        overlay: true,
        tk: { propsOf: () => ({ type: 'image', src: '/photo.webp', alt: 'Photo', width: 800, height: 1200 }) } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    // A lead image is never deferred, hidden for a reveal, or lazy.
    expect(wrapper.find('img').exists()).toBe(lead)
    if (lead) {
      const img = wrapper.get('img')

      expect(img.attributes('loading')).toBe(loading)
      expect(img.attributes('fetchpriority')).toBe(priority)
      expect(wrapper.html()).not.toContain('motion-safe:opacity-0')
    }
    wrapper.unmount()
  })

  it.each([
    ['video', false, 'Video title', false, true],
    ['video', true, 'Video title', true, true],
    ['image', false, '   ', false, false],
  ])('handles %s preview titles with overlay=%s', async (type, overlay, title, over, visible) => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 0,
        node: h('div'),
        titleDisplay: 'over',
        overlay,
        tk: { propsOf: () => ({ type, title, src: '/preview.webp' }) } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    expect(wrapper.find('figcaption').exists()).toBe(visible)
    if (visible) expect(wrapper.get('figcaption').classes().includes('media-item-title--over')).toBe(over)
    wrapper.unmount()
  })

  it.each([
    ['over', 'Video title', true],
    ['below', 'Video title', false],
    ['hidden', 'Video title', false],
    ['over', '   ', false],
  ])('uses a corner play indicator only for a visible overlay title (%s, %s)', async (titleDisplay, title, corner) => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 2,
        node: h('div'),
        overlay: true,
        titleDisplay,
        tk: { propsOf: () => ({ type: 'video', title, src: '/preview.webp' }) } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })
    const trigger = wrapper.get('button[aria-label^="Open video modal"]')
    const icon = trigger.get('.i-lucide\\:play')

    expect(icon.classes()).toContain(corner ? 'size-6' : 'size-9')
    expect(icon.element.parentElement?.classList.contains('end-5')).toBe(corner)
    expect(trigger.classes()).toContain('inset-0')
    expect(trigger.classes()).toContain('focus-visible:outline-2')
    if (corner) expect(wrapper.get('figcaption').classes()).toContain('pe-14')
    await trigger.trigger('click')
    expect(wrapper.emitted('open')).toEqual([[2]])
    wrapper.unmount()
  })

  it('animates a stable element when video renders multiple roots', async () => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        direction: 'fade-up',
        index: 0,
        node: h('div'),
        tk: { propsOf: () => ({ type: 'video', mid: '84' }) } as Pick<SlotsToolkit, 'propsOf'>,
      },
      global: {
        stubs: {
          MediaVideo: defineComponent({
            setup: () => () => [h('img', { alt: 'Video poster' }), h('video')],
          }),
        },
      },
    })

    const poster = wrapper.get('img').element

    expect(poster.parentElement?.tagName).toBe('DIV')
    expect(poster.parentElement).toBe(wrapper.get('video').element.parentElement)
    // One wrapper reveals both roots, through the shared reveal.
    expect(poster.parentElement?.classList.contains('reveal-motion')).toBe(true)
    wrapper.unmount()
  })

  // Sized to its box from the server HTML on: a thumbnail sized only after
  // hydration is downloaded twice.
  it.each(['image', 'video'])('sizes the preview of an overlay %s for its fixed-height box', async (type) => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 0,
        mediaHeight: 'break',
        node: h('div'),
        overlay: true,
        tk: { propsOf: () => ({ type, src: '/preview.webp', width: 1920, height: 1080 }) } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    expect(wrapper.get('img').attributes('sizes')).not.toMatch(/^auto/)
    expect(wrapper.find('picture > source').exists()).toBe(true)
    wrapper.unmount()
  })

  it('passes a contextual corner style to visual media', async () => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 0,
        node: h('div'),
        roundedClass: 'rounded-none',
        tk: {
          propsOf: () => ({
            alt: 'Full-width image',
            src: '/full-width.webp',
            type: 'image',
          }),
        } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    expect(wrapper.get('.media').classes()).toContain('rounded-none')
    expect(wrapper.get('img').classes()).toContain('rounded-none')
  })

  it('applies a responsive height preset to the media wrapper', async () => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 0,
        node: h('div'),
        wrapperClass: 'h-[clamp(20rem,40vw,40rem)]',
        tk: {
          propsOf: () => ({
            alt: 'Wide location image',
            src: '/location.webp',
            type: 'image',
          }),
        } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    expect(wrapper.get('.media').classes())
      .toContain('h-[clamp(20rem,40vw,40rem)]')
    expect(wrapper.get('img').classes()).toContain('h-full')
    expect(wrapper.get('img').classes()).toContain('object-cover')
  })

  it('keeps revealed media visible when reduced motion is requested', async () => {
    const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
    )
    const mediaProps = {
      alt: 'Example logo',
      src: '/logo.webp',
      type: 'image' as const,
    }
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        direction: 'fade-up',
        index: 0,
        node: h('div'),
        tk: {
          propsOf: () => mediaProps,
        } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    expect(wrapper.html()).not.toContain('motion-safe:opacity-0')
  })

  it('keeps overlay media visible when no reveal direction is configured', async () => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 0,
        node: h('div'),
        overlay: true,
        tk: {
          propsOf: () => ({
            alt: 'Project detail',
            src: '/project-detail.webp',
            type: 'image',
          }),
        } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    const trigger = wrapper.get('button[aria-label^="Open media modal"]')

    expect(trigger.attributes('aria-label')).toBe('Open media modal: Project detail')
    expect(trigger.find('div, a, button, h1, h2, h3').exists()).toBe(false)
    expect(trigger.element.parentElement).toBe(wrapper.get('.media').element)
    expect(wrapper.get('img').element.parentElement).toBe(trigger.element.parentElement)
    await trigger.trigger('click')
    expect(wrapper.emitted('open')).toEqual([[0]])
    expect(trigger.element.parentElement?.classList).not.toContain('motion-safe:opacity-0')
  })

  it('reveals a gallery with no Animation set, unless the paragraph or theme turns it off', async () => {
    const theme = useAppConfig().stirTheme
    const mountGalleryItem = async (direction?: string, pageAnimation?: string) => {
      const Page = defineComponent({
        setup() {
          if (pageAnimation) provideRevealMotionScope(() => pageAnimation)
          return () => h(MediaItem, {
            index: 1,
            direction,
            node: h('div'),
            revealMode: 'gallery',
            tk: { propsOf: () => ({ type: 'image', src: '/gallery.webp', alt: 'Gallery image' }) } as Pick<SlotsToolkit, 'propsOf'>,
          })
        },
      })
      const wrapper = await mountSuspended(Page)
      const revealed = wrapper.find('.reveal-motion').exists()

      wrapper.unmount()
      return revealed
    }

    expect(await mountGalleryItem()).toBe(true)
    expect(await mountGalleryItem('off')).toBe(false)
    // A page whose Animation is off still fades its galleries in.
    expect(await mountGalleryItem(undefined, 'off')).toBe(true)
    theme.media.galleryReveal = false
    try {
      expect(await mountGalleryItem()).toBe(false)
    }
    finally {
      theme.media.galleryReveal = 'fade'
    }
  })

  it('uses the shared untinted play indicator for modal video triggers', async () => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 0,
        node: h('div'),
        overlay: true,
        tk: {
          propsOf: () => ({
            alt: 'Video preview',
            src: '/video-preview.webp',
            type: 'video',
          }),
        } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    const trigger = wrapper.get('[aria-label^="Open video modal"]')
    const playIcon = trigger.get('.i-lucide\\:play')

    expect(trigger.classes()).not.toContain('after:bg-black/30')
    expect(playIcon.element.parentElement?.classList).toContain('bg-black/80')
    expect(playIcon.classes()).toContain('size-9')
  })

  it('preserves explicit delivery sizes over the layout slot', async () => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        index: 0,
        node: h('div'),
        tk: {
          propsOf: () => ({
            alt: 'Full-width image',
            deliverySizes: 'sm:100vw xl:960px',
            src: '/full.webp',
            type: 'image',
          }),
        } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    expect(wrapper.get('img').attributes('sizes'))
      .toBe('(max-width: 1279px) 100vw, 960px')
  })

  it('reveals animated overlay media through the shared reveal, visible in the server HTML', async () => {
    const wrapper = await mountSuspended(MediaItem, {
      props: {
        direction: 'fade-up',
        index: 0,
        node: h('div'),
        overlay: true,
        tk: {
          propsOf: () => ({
            alt: 'Animated project detail',
            src: '/animated-project-detail.webp',
            type: 'image',
          }),
        } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    const revealed = wrapper.get('[aria-label^="Open media modal"]').element.parentElement?.classList

    expect(revealed).toContain('reveal-motion')
    expect(revealed).not.toContain('motion-safe:opacity-0')
  })

  it('activates a deferred gallery source near the viewport', async () => {
    let callback: IntersectionObserverCallback | undefined
    const disconnect = vi.fn()

    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(observerCallback: IntersectionObserverCallback) {
          callback = observerCallback
        }

        disconnect = disconnect
        observe() {}
        takeRecords() { return [] }
        unobserve() {}
      },
    )

    const wrapper = await mountSuspended(MediaItem, {
      props: {
        deferLoad: true,
        index: 2,
        node: h('div'),
        tk: {
          propsOf: () => ({
            alt: 'Deferred gallery image',
            height: 800,
            src: '/gallery.webp',
            srcset: '/gallery-480.webp 480w, /gallery-640.webp 640w',
            type: 'image',
            width: 600,
          }),
        } as Pick<SlotsToolkit, 'propsOf'>,
      },
    })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('.media').attributes('aria-busy')).toBe('true')
    expect(callback).toBeTypeOf('function')

    callback!(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      { disconnect } as unknown as IntersectionObserver,
    )
    await nextTick()

    expect(wrapper.get('img').attributes('src')).toContain('/gallery.webp')
    expect(wrapper.get('.media').attributes('aria-busy')).toBeUndefined()
    expect(disconnect).toHaveBeenCalledOnce()

    await wrapper.setProps({ deferLoad: false })
    await wrapper.setProps({ deferLoad: true })

    expect(wrapper.get('img').attributes('src')).toContain('/gallery.webp')
    expect(wrapper.get('.media').attributes('aria-busy')).toBeUndefined()
  })
})
