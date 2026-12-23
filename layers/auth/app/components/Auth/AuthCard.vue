<script setup lang="ts">
import { createReusableTemplate } from '@vueuse/core'
import type { FormErrorEvent, FormSubmitEvent, AuthFormField, FormError  } from '@nuxt/ui'
import type { AuthFormSlots, AuthFormState } from '../../types/auth'
import { authLayoutContextKey } from '../../utils/authLayout'

const props = defineProps<{
  title: string
  description: string
  icon?: string
  fields: AuthFormField[]
  submit?: Record<string, unknown>
  loading?: boolean
  validate?: (
    state: Record<string, unknown>,
  ) => FormError<string>[] | Promise<FormError<string>[]>
}>()

const authTheme = useAuthTheme()
const authLayout = inject(authLayoutContextKey, undefined)
const isCardSplit = computed(() =>
  authLayout?.value.layout === 'card-split' && Boolean(authLayout.value.image),
)
const isPageSplit = computed(() =>
  authLayout?.value.layout === 'page-split' && Boolean(authLayout.value.image),
)
const isStudio = computed(() => authLayout?.value.layout === 'studio')
const isImageFirst = computed(() => authLayout?.value.imagePosition !== 'right')
const cardImageStyle = computed(() =>
  authLayout?.value.image
    ? ({ backgroundImage: `url('${authLayout.value.image}')` } as const)
    : undefined,
)
const formIcon = computed(() => {
  if (authLayout?.value.showIcon === false) {
    return undefined
  }

  return props.icon || 'i-lucide-lock'
})
const authFormPaddingClass = 'p-6'
const submitButton = computed(() => ({
  ...authTheme.value.submitButton,
  ...props.submit,
  label: typeof props.submit?.label === 'string' ? props.submit.label : 'Continue',
}))
// The studio layout names the site by its logo, when its navigation has one.
const appConfig = useAppConfig()
const hasSiteLogo = computed(() =>
  (appConfig.stirTheme as { navigation?: { logo?: unknown } } | undefined)?.navigation?.logo === true,
)
const showLogo = computed(() =>
  authTheme.value.showLogo ?? (isStudio.value && hasSiteLogo.value),
)
const logoClass = computed(() => authTheme.value.logoClass || (isStudio.value ? 'h-12' : 'h-8'))
const formPanelProps = computed(() => ({
  title: props.title,
  description: props.description,
  fields: props.fields,
  icon: formIcon.value,
  loading: props.loading,
  submit: submitButton.value,
  ui: isStudio.value
    ? { header: 'text-left', leading: 'mb-6', ...authTheme.value.formUi }
    : authTheme.value.formUi,
  validate: props.validate,
}))

defineEmits<{
  submit: [event: FormSubmitEvent<AuthFormState>]
  error: [event: FormErrorEvent]
}>()

defineSlots<AuthFormSlots>()

// One form for the three layouts, which differ only in what surrounds it.
const [DefineFormPanel, FormPanel] = createReusableTemplate()
</script>

<template>
  <DefineFormPanel>
    <AuthFormPanel
      v-bind="formPanelProps"
      @error="$emit('error', $event)"
      @submit="$emit('submit', $event)"
    >
      <template v-if="showLogo" #leading>
        <ULink aria-label="Home" class="inline-flex rounded-md" to="/">
          <AppLogo :add-classes="logoClass" icon-only />
        </ULink>
      </template>
      <template #password-field="{ state, field }">
        <slot :field="field" name="password-field" :state="state" />
      </template>
      <template #confirmPassword-field="{ state, field }">
        <slot :field="field" name="confirmPassword-field" :state="state" />
      </template>
      <template #password-hint>
        <slot name="password-hint" />
      </template>
      <template #validation>
        <slot name="validation" />
      </template>
      <template #footer>
        <slot name="footer" />
      </template>
    </AuthFormPanel>
  </DefineFormPanel>

  <AuthPageCard
    v-if="isCardSplit"
    split
  >
    <div class="grid w-full bg-default lg:grid-cols-2">
      <div
        aria-hidden="true"
        :class="['min-h-64 bg-cover bg-center bg-no-repeat lg:min-h-full', !isImageFirst && 'order-last']"
        :style="cardImageStyle"
      />
      <FormPanel :class="['flex h-full w-full flex-col justify-center', authFormPaddingClass]" />
    </div>
  </AuthPageCard>

  <FormPanel
    v-else-if="isPageSplit"
    :class="[
      'w-full rounded-lg bg-default shadow-lg ring ring-default lg:bg-transparent lg:shadow-none lg:ring-0',
      authFormPaddingClass,
    ]"
  />

  <AuthPageCard v-else>
    <FormPanel />
  </AuthPageCard>
</template>
