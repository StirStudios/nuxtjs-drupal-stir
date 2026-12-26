import { useAppConfig } from '#imports'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, inject, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MediaImage from '../../../layers/theme/app/components/global/Media/Image.vue'
import ParagraphCarousel from '../../../layers/theme/app/components/global/Paragraph/Carousel.vue'
import { imageSlotKey } from '../../../layers/theme/app/utils/imageDelivery'

const preferredMotion = ref<'no-preference' | 'reduce'>('no-preference')

vi.mock('@vueuse/core', async (importOriginal) => {
  const original = await importOriginal<typeof import('@vueuse/core')>()

  return {
    ...original,
    useIntersectionObserver: (
      _target: unknown,
      _callback: (entries: Array<{ isIntersecting: boolean }>) => void,
    ) => {
      return {
        isSupported: ref(true),
        stop: vi.fn(),
      }
    },
    usePreferredReducedMotion: () => preferredMotion,
  }
})

describe('ParagraphCarousel (Nuxt runtime)', () => {
  beforeEach(() => {
    preferredMotion.value = 'no-preference'
  })

  it.each(['carousel', 'marquee'])('normalizes original hero media through a nested %s renderer', async (presentation) => {
    const ProjectTeaser = defineComponent({
      setup: () => () => h(MediaImage, {
        src: '/hero.jpg', loading: 'eager', fetchpriority: 'high', noWrapper: true,
      }),
    })
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: { presentation, items: [h(ProjectTeaser), h(ProjectTeaser)] },
    })

    expect(wrapper.findAll('img').length).toBeGreaterThanOrEqual(2)
    for (const image of wrapper.findAll('img')) {
      expect(image.attributes()).toMatchObject({ loading: 'lazy', fetchpriority: 'auto' })
    }
    wrapper.unmount()
  })

  it.each([
    [true, 'carousel', true],
    [false, 'carousel', false],
    [true, 'marquee', false],
  ])('pads for dot indicators only when they show (dots %s, %s)', async (carouselIndicators, presentation, padded) => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: { carouselIndicators, presentation, items: [h('article', 'One'), h('article', 'Two')] },
    })
    const padding = useAppConfig().stirTheme.carousel.padding ?? ''

    expect(padding).not.toBe('')
    expect(wrapper.classes().includes(padding)).toBe(padded)
    wrapper.unmount()
  })

  it('passes the exact Drupal interval to Nuxt UI without starting off-screen', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        carouselInterval: 10000,
        items: [h('article', 'One'), h('article', 'Two')],
      },
    })

    expect(wrapper.getComponent({ name: 'UCarousel' }).props('autoplay')).toMatchObject({
      delay: 10000,
      playOnInit: false,
      stopOnInteraction: true,
      stopOnMouseEnter: false,
      stopOnFocusIn: false,
    })
  })

  it('disables automatic motion when reduced motion is preferred', async () => {
    preferredMotion.value = 'reduce'

    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        carouselAutoscroll: false,
        carouselInterval: 10000,
        items: [h('article', 'One'), h('article', 'Two')],
      },
    })

    expect(wrapper.getComponent({ name: 'UCarousel' }).props('autoplay')).toBe(false)
    expect(wrapper.getComponent({ name: 'UCarousel' }).props('autoScroll')).toBe(false)
  })

  it('does not initialize autoplay for a single slide', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        carouselInterval: 10000,
        items: [h('article', 'Only slide')],
      },
    })

    expect(wrapper.getComponent({ name: 'UCarousel' }).props('autoplay')).toBe(false)
  })

  it('does not initialize auto-scroll for a single slide', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        carouselAutoscroll: true,
        items: [h('article', 'Only slide')],
      },
    })

    expect(wrapper.getComponent({ name: 'UCarousel' }).props('autoScroll')).toBe(false)
  })

  it('gives nested slides one slide\'s share of the carousel', async () => {
    const NodeSlide = defineComponent({
      name: 'NodeSlide',
      props: { uid: String },
      setup: () => {
        const slot = inject(imageSlotKey)

        return () => h('article', { 'data-width': String(slot?.value(1400)) }, 'Nested node')
      },
    })
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        gridItems: { columns: { default: 1, lg: 2 } },
        items: [h(NodeSlide, { uid: '2' }), h(NodeSlide, { uid: '3' })],
      },
    })

    // Without a parent layout the carousel sits in the theme container (1336px at 1400).
    expect(wrapper.get('[data-width]').attributes('data-width')).toBe(String(1336 / 2))
  })

  it('releases arrow focus after pointer activation', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        items: [h('article', 'One'), h('article', 'Two')],
      },
    })
    const arrow = document.createElement('button')

    arrow.dataset.slot = 'next'
    const blur = vi.spyOn(arrow, 'blur')

    wrapper.element.append(arrow)

    arrow.dispatchEvent(new Event('pointerup', { bubbles: true }))

    expect(blur).toHaveBeenCalledOnce()
  })

  it('renders marquee presentation with the native Nuxt UI marquee', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        presentation: 'marquee',
        carouselInterval: 5000,
        marqueeDuration: 100,
        marqueeOrientation: 'vertical',
        marqueeOverlay: true,
        marqueePauseOnHover: false,
        marqueeReverse: true,
        items: [h('a', { href: '/one' }, 'One'), h('a', { href: '/two' }, 'Two')],
      },
    })

    const marquee = wrapper.getComponent({ name: 'UMarquee' })

    expect(marquee.classes()).toContain('stir-marquee')
    expect(marquee.attributes('style')).toContain('--duration: 100s')
    expect(marquee.props('orientation')).toBe('vertical')
    expect(marquee.props('repeat')).toBe(4)
    expect(marquee.props('overlay')).toBe(true)
    expect(marquee.props('pauseOnHover')).toBe(false)
    expect(marquee.props('reverse')).toBe(true)
    expect(wrapper.findComponent({ name: 'UCarousel' }).exists()).toBe(false)
  })

  it.each(['carousel', 'marquee'])('keeps %s paused after focus leaves until explicitly resumed', async (presentation) => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: { presentation, items: [h('a', { href: '/one' }, 'One'), h('a', { href: '/two' }, 'Two')] },
    })
    const pause = wrapper.get('button[aria-controls]')

    expect(wrapper.findAll(`[id="${pause.attributes('aria-controls')}"]`)).toHaveLength(1)
    expect(pause.text()).toBe('Pause automatic scrolling')
    await wrapper.get('a').trigger('focusin')
    await wrapper.get('a').trigger('focusout')
    expect(pause.text()).toBe('Start automatic scrolling')
    await pause.trigger('click')
    expect(pause.text()).toBe('Pause automatic scrolling')
    await pause.trigger('click')
    await wrapper.get('a').trigger('mouseleave')
    expect(pause.text()).toBe('Start automatic scrolling')
    wrapper.unmount()
  })

  it.each([
    [{ id: 308 }, 'Carousel'],
    [{ id: 308, carouselFade: true }, 'Slideshow'],
    [{ id: 308, presentation: 'marquee' }, 'Carousel'],
    [{ id: 308, header: '  Our partners ' }, 'Our partners'],
    [{ id: 308, header: '   ' }, 'Carousel'],
  ])('names the region without exposing paragraph ids (%o)', async (props, name) => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: { ...props, items: [h('a', { href: '/one' }, 'One'), h('a', { href: '/two' }, 'Two')] },
    })

    expect(wrapper.get('[aria-label]:not(button)').attributes('aria-label')).toBe(name)
    wrapper.unmount()
  })

  it('numbers same-named carousels by page order', async () => {
    const items = [h('a', { href: '/one' }, 'One'), h('a', { href: '/two' }, 'Two')]
    const first = await mountSuspended(ParagraphCarousel, { props: { items }, attachTo: document.body })
    const second = await mountSuspended(ParagraphCarousel, { props: { items }, attachTo: document.body })

    expect(second.get('[role="region"]').attributes('aria-label')).toBe('Carousel 2')
    first.unmount()
    second.unmount()
  })

  it('shows a focus indicator on the carousel region', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: { items: [h('a', { href: '/one' }, 'One'), h('a', { href: '/two' }, 'Two')] },
    })

    expect(wrapper.get('[role="region"]').classes()).toContain('focus-visible:outline-2')
    wrapper.unmount()
  })

  it('labels the fade pause control as a slideshow control', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: { carouselFade: true, items: [h('a', { href: '/one' }, 'One'), h('a', { href: '/two' }, 'Two')] },
    })

    expect(wrapper.get('button[aria-controls]').text()).toBe('Pause slideshow')
    wrapper.unmount()
  })

  it('uses efficient horizontal marquee defaults', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        presentation: 'marquee',
        items: [h('article', 'One'), h('article', 'Two')],
      },
    })
    const marquee = wrapper.getComponent({ name: 'UMarquee' })

    expect(marquee.props('orientation')).toBe('horizontal')
    expect(marquee.findAll('article')).toHaveLength(4)
    expect(marquee.props('overlay')).toBe(false)
    expect(marquee.props('pauseOnHover')).toBe(true)
    expect(marquee.props('reverse')).toBe(false)
  })

  it('lets consumers override horizontal repetition without changing vertical defaults', async () => {
    const theme = useAppConfig().stirTheme
    const previous = theme.carousel.marqueeRepeat.horizontal

    theme.carousel.marqueeRepeat.horizontal = 3

    try {
      const wrapper = await mountSuspended(ParagraphCarousel, {
        props: {
          presentation: 'marquee',
          items: [h('article', 'One'), h('article', 'Two')],
        },
      })

      expect(wrapper.getComponent({ name: 'UMarquee' }).findAll('article')).toHaveLength(6)
      expect(theme.carousel.marqueeRepeat.vertical).toBe(4)
      wrapper.unmount()
    } finally {
      theme.carousel.marqueeRepeat.horizontal = previous
    }
  })

  it('omits the marquee pause control when reduced motion is preferred', async () => {
    preferredMotion.value = 'reduce'

    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: {
        presentation: 'marquee',
        items: [h('article', 'One'), h('article', 'Two')],
      },
    })

    expect(wrapper.find('.stir-marquee').exists()).toBe(true)
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'UMarquee' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'UCarousel' }).exists()).toBe(false)
  })

  it('renders the pause control on the server whatever the motion preference', async () => {
    preferredMotion.value = 'reduce'
    let onFirstRender: boolean | undefined

    const wrapper = await mountSuspended(ParagraphCarousel, {
      props: { items: [h('article', 'One'), h('article', 'Two')] },
      global: {
        stubs: {
          // Records whether the control is part of the first render.
          UButton: defineComponent({ setup: () => { onFirstRender = true; return () => h('button') } }),
        },
      },
    })

    expect(onFirstRender).toBe(true)
    expect(wrapper.find('button').exists()).toBe(false)
    wrapper.unmount()
  })

  it('keeps legacy media when the ordered items slot is empty', async () => {
    const wrapper = await mountSuspended(ParagraphCarousel, {
      slots: {
        items: () => [],
        media: () => h('article', 'Legacy media'),
      },
    })

    expect(wrapper.text()).toContain('Legacy media')
  })
})
