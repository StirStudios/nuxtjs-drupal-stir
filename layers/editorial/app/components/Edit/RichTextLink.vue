<script setup lang="ts">
import type { LinkAddress } from './LinkSearchInput.vue'
import { richTextHref } from '../../utils/richTextLink'

/**
 * The rich text editor's link panel: the same Link box as a block's link,
 * for the selected text. Escape closes an open list, then this panel, never
 * the text editor around it.
 */
const props = defineProps<{ href: string }>()

const emit = defineEmits<{
  apply: [href: string]
  remove: []
  close: []
}>()

const address = ref<LinkAddress | undefined>(props.href ? { uri: props.href, label: props.href } : undefined)
const error = ref('')
const panel = useTemplateRef<HTMLElement>('panel')

function apply(): void {
  const href = address.value ? richTextHref(address.value) : ''

  if (href === null) {
    error.value = 'That address can’t be used. Use a page, a web address, an email or a phone number.'
    return
  }
  if (href === '') emit('remove')
  else emit('apply', href)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  // The text editor listens for Escape too; this panel answers it first.
  event.stopPropagation()
  event.preventDefault()
  if ((event.target as HTMLElement | null)?.getAttribute('aria-expanded') === 'true') return
  emit('close')
}

onMounted(() => panel.value?.querySelector<HTMLElement>('input')?.focus())
</script>

<template>
  <div
    ref="panel"
    aria-label="Link"
    class="admin-ui admin-ui-scope admin-ui-panel max-w-full space-y-2 rounded-lg p-3"
    data-rich-text-link
    role="group"
    @keydown="onKeydown"
  >
    <UFormField help="Search for a page, or type an address." label="Link">
      <EditLinkSearchInput v-model="address" />
    </UFormField>
    <p v-if="error" class="admin-ui-status-error text-sm" role="alert">{{ error }}</p>
    <div class="flex flex-wrap justify-end gap-2">
      <UButton v-if="href" color="neutral" icon="i-lucide-link-2-off" label="Remove link" size="sm" variant="ghost" @click="emit('remove')" />
      <UButton color="neutral" icon="i-lucide-x" label="Cancel" size="sm" variant="soft" @click="emit('close')" />
      <UButton color="neutral" icon="i-lucide-check" label="Apply" size="sm" variant="solid" @click="apply" />
    </div>
  </div>
</template>
