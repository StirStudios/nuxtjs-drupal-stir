import { useEventListener, useMediaQuery, usePreferredReducedMotion } from '@vueuse/core'
import type { MaybeRefOrGetter, Ref } from 'vue'

interface DeferredVideoSourceOptions {
  enabled: MaybeRefOrGetter<boolean>
  minWidth: MaybeRefOrGetter<number>
  source: MaybeRefOrGetter<string | undefined>
  strategy: MaybeRefOrGetter<'after-load' | 'immediate'>
  videoElement?: Ref<HTMLVideoElement | null>
}

export function useDeferredVideoSource(options: DeferredVideoSourceOptions) {
  const isActive = ref(false)
  const reducedMotion = usePreferredReducedMotion()
  const minWidth = computed(() => toValue(options.minWidth))
  const isWideEnough = useMediaQuery(() => minWidth.value > 0 ? `(min-width: ${minWidth.value}px)` : 'all')
  const isEligible = computed(() =>
    reducedMotion.value !== 'reduce' && (minWidth.value <= 0 || isWideEnough.value),
  )
  let animationFrame: number | undefined

  async function activate(): Promise<void> {
    if (
      !toValue(options.enabled)
      || isActive.value
      || !toValue(options.source)
    ) {
      return
    }

    isActive.value = true
    await nextTick()
    options.videoElement?.value?.load()
  }

  function activateOnAnimationFrame(): void {
    animationFrame = requestAnimationFrame(() => {
      animationFrame = undefined
      void activate()
    })
  }

  function deactivate(): void {
    if (!isActive.value) return

    isActive.value = false
    options.videoElement?.value?.pause()
    void nextTick(() => options.videoElement?.value?.load())
  }

  function scheduleActivation(): void {
    if (!isEligible.value) {
      deactivate()
      return
    }

    if (
      !toValue(options.enabled)
      || toValue(options.strategy) === 'immediate'
    ) {
      void activate()
      return
    }

    // Before then, the window's load event schedules it.
    if (document.readyState === 'complete') activateOnAnimationFrame()
  }

  useEventListener('load', scheduleActivation, { once: true })
  onMounted(scheduleActivation)
  watch(isEligible, scheduleActivation)
  onBeforeUnmount(() => {
    if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
  })

  return { isActive }
}
