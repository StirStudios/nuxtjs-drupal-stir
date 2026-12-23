<script setup lang="ts">
import { authLayoutContextKey } from '../../utils/authLayout'
import { resolveAuthCardConfig, resolveAuthPageKey } from '../../utils/authTheme'

const props = withDefaults(defineProps<{
  headerFull?: boolean
  split?: boolean
}>(), {
  headerFull: false,
  split: false,
})

const route = useRoute()
const authTheme = useAuthTheme()
const pageKey = computed(() => resolveAuthPageKey(route))
const cardConfig = computed(() =>
  resolveAuthCardConfig(authTheme.value, pageKey.value),
)
const authLayout = inject(authLayoutContextKey, undefined)
// The studio layout has a calm side of its own, so the card drops its frame.
const isStudio = computed(() => authLayout?.value.layout === 'studio')
const cardClass = computed(() =>
  cardConfig.value.class || (isStudio.value ? 'rounded-none bg-transparent shadow-none ring-0' : 'shadow-lg'),
)
const cardUi = computed(() => {
  const ui = {
    container: props.split || isStudio.value ? 'p-0 sm:p-0' : 'p-6 sm:p-6',
    footer: 'text-center text-sm text-muted',
    wrapper: 'w-full',
    ...cardConfig.value.ui,
    ...(props.headerFull ? { header: 'w-full' } : {}),
  }

  // Flex children default to min-width: auto, so one wide child (a long
  // unbroken label) would stretch the card past its max width. min-w-0 comes
  // first, so a theme's own container or wrapper classes still override it.
  return {
    ...ui,
    container: ['min-w-0', ui.container].filter(Boolean).join(' '),
    wrapper: ['min-w-0', ui.wrapper].filter(Boolean).join(' '),
  }
})
</script>

<template>
  <UPageCard
    class="w-full"
    :class="[cardClass, { 'overflow-hidden text-left': split }]"
    :ui="cardUi"
    :variant="cardConfig.variant || 'outline'"
  >
    <template v-if="$slots.header" #header>
      <slot name="header" />
    </template>
    <slot />
    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
  </UPageCard>
</template>
