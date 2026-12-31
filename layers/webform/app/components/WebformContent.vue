<script setup lang="ts">
import type { FormError, FormErrorEvent } from '@nuxt/ui'
import type { WebformFieldProps, WebformState } from '#stir/types'
import type { WebformValidationSchema } from '#stir-webform/utils/buildValidationSchema'
import { trustedDrupalHtml } from '#stir/utils/trustedDrupalHtml'
import { resolveUiSize, type UiSize } from '#stir/utils/nuxtUiProps'
import { compositePartNames } from '#stir-webform/utils/webformFieldTypes'
import { hasLaterWizardPage, resolveWizardPages, wizardChoiceField, wizardPageFieldNames } from '#stir-webform/utils/webformWizard'

type WebformThemeConfig = {
  buttonClass?: string
  showToasts?: boolean
  submitButtonSize?: unknown
  formClass?: string
  fieldGroupHeader?: string
  autoAdvanceNotice?: string
  description?: string
  wizardPageTitle?: string
  response?: string
  submitAlign?: string
  submitComponent?: string
  fieldVariant?: string
}

const props = defineProps<{
  fields: Record<string, WebformFieldProps>
  state: WebformState
  schema?: WebformValidationSchema
  isFormSubmitted: boolean
  isLoading: boolean
  isSchemaReady: boolean
  orderedFieldNames: string[]
  themeWebform: WebformThemeConfig
  groupedFields: Record<string, string[]>
  shouldRenderGroupContainer: (fieldName: string) => boolean
  shouldRenderIndividualField: (fieldName: string) => boolean
  getGroupFields: (parentName: string) => string[]
  isContainerVisible: (containerName: string) => boolean
  submitButtonLabel: string
  webformConfirmation: string
  turnstileToken: string
  submissionError?: string
  editLink?: string
  parentUuid?: string
}>()

const emit = defineEmits<{
  (e: 'submit', event: { data: Record<string, unknown> }): void
  (e: 'error', event: Pick<FormErrorEvent, 'errors'>): void
  (e: 'update:turnstileToken', value: string): void
}>()

// Spacing depends on whether the site uses floating labels.
const layout = useStirWebformTheme()
const form = useTemplateRef('form')
const pageHeading = useTemplateRef<HTMLElement>('pageHeading')
const confirmation = useTemplateRef<HTMLElement>('confirmation')

// Drupal Webform wizard pages: one page at a time, each validated before the
// next; the last page submits every value once. Pages hidden by conditions
// are skipped. Forms without wizard pages render all fields as before.
const wizardPages = computed(() =>
  resolveWizardPages(props.fields, props.orderedFieldNames, props.state),
)
const isWizard = computed(() => wizardPages.value.length > 0)
const rowOf = (fieldName: string): string | undefined => {
  const row = props.fields[fieldName]?.row

  return typeof row === 'string' ? row : undefined
}
const rowFields = (row: string) => props.orderedFieldNames.filter(name => rowOf(name) === row)
// A row's columns: each field on its own, or a container's fields stacked.
const rowCells = (row: string) => {
  const cells = new Map<string, string[]>()

  for (const name of rowFields(row)) {
    const column = props.fields[name]?.column
    const key = typeof column === 'string' ? column : name

    cells.set(key, [...(cells.get(key) ?? []), name])
  }

  return [...cells.values()]
}
// Written out in full so Tailwind finds them; a phone stacks the row.
const rowColumns = (row: string) =>
  ['', '', 'sm:grid-cols-2', 'sm:grid-cols-3', 'sm:grid-cols-4'][rowCells(row).length] ?? 'sm:grid-cols-4'
const stepperItems = computed(() =>
  wizardPages.value.map((page, index) => ({
    value: index,
    title: page.title ?? `Step ${index + 1}`,
    disabled: index > pageIndex.value,
  })),
)
const pageIndex = ref(0)
const currentPage = computed(() =>
  wizardPages.value[Math.min(pageIndex.value, wizardPages.value.length - 1)],
)
const isLastPage = computed(
  () => !isWizard.value || (
    pageIndex.value >= wizardPages.value.length - 1
    && !hasLaterWizardPage(props.fields, props.orderedFieldNames, currentPage.value?.key, props.state)
  ),
)
const isOnCurrentPage = (fieldName: string) => {
  if (!isWizard.value) return true
  const page = (props.fields[fieldName] as { page?: { key: string } | null } | undefined)?.page

  return !page || page.key === currentPage.value?.key
}

const FIRST_FIELD = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [role="radio"], [role="checkbox"]'

async function goToPage(index: number) {
  pageIndex.value = index
  await nextTick()

  // A page without a title has no heading to land on, so its first field
  // takes focus; otherwise focus would fall to the page when Next turns into
  // Submit.
  const formElement = (form.value as { $el?: Element } | null)?.$el
  const target = pageHeading.value ?? formElement?.querySelector<HTMLElement>(FIRST_FIELD)

  target?.focus()
}

// A page that asks a single radio question moves on as soon as it is
// answered, but only where the notice above it says so (WCAG 3.2.2): a
// change of step on input needs advance notice, whatever the input.
const autoAdvanceNotice = computed(() => props.themeWebform.autoAdvanceNotice?.trim() ?? '')
const choiceField = computed(() => isWizard.value && autoAdvanceNotice.value
  ? wizardChoiceField(props.fields, props.orderedFieldNames, currentPage.value?.key)
  : undefined)

// Only a click or tap moves on. Arrow keys select a radio as they move
// through the options, so a keyboard answer waits for Next (WCAG 3.2.2).
const answeredByPointer = ref(false)

// Only an answer given on this page counts: going Back to it shows the
// earlier answer, which must not move on again.
watch(
  () => [currentPage.value?.key, choiceField.value ? props.state[choiceField.value] : undefined] as const,
  ([page, value], [previousPage, previous]) => {
    if (page === previousPage && value && value !== previous && answeredByPointer.value && !isLastPage.value) void nextPage()
  },
)

// A link that already answers the first page's question (Webform's
// prepopulate) opens on the page after it. Back still returns to the
// question; focus stays put, as on any page load.
onMounted(() => {
  if (pageIndex.value === 0 && choiceField.value && props.state[choiceField.value] && !isLastPage.value) pageIndex.value = 1
})

async function nextPage() {
  // Until validation loads, every answer would pass.
  if (submitDisabled.value) return

  // UForm validates exact names, and a composite's errors are on its parts. An
  // errorPattern on the composite would repeat each part's error on the group.
  const names = wizardPageFieldNames(props.fields, props.orderedFieldNames, currentPage.value?.key)
    .flatMap(name => [name, ...compositePartNames(props.fields[name]!, name)])

  try {
    await form.value?.validate({ name: names, silent: false })
  } catch (error) {
    // UForm shows the errors on this page's fields; hand them on like a
    // failed submit, so focus moves to the first invalid field.
    // Nuxt UI rejects with its FormValidationException, which lists them.
    const errors = (error as { errors?: unknown })?.errors

    if (Array.isArray(errors)) emit('error', { errors })
    return
  }

  // Answers on this page may reveal the next one; with none left, submit.
  await nextTick()
  if (pageIndex.value + 1 < wizardPages.value.length) {
    await goToPage(pageIndex.value + 1)
  } else {
    form.value?.submit()
  }
}

// The form is replaced by its confirmation, so focus would fall to the page;
// moving it there has screen readers read the confirmation. The site's own
// scroll-to-top setting decides the scroll.
watch(() => props.isFormSubmitted, async (submitted) => {
  if (!submitted) return
  await nextTick()
  confirmation.value?.focus({ preventScroll: true })
})

const validateOn: Array<'blur' | 'change' | 'input'> = ['blur', 'change', 'input']
const trustedHtml = (value?: string) => trustedDrupalHtml(value)
const buttonSize = computed<UiSize>(() =>
  resolveUiSize(props.themeWebform.submitButtonSize, 'md'),
)
const submitDisabled = computed(
  () => !props.isSchemaReady || props.isLoading,
)
const nuxtApp = useNuxtApp()
const submitComponent = computed(() => {
  const componentName = props.themeWebform.submitComponent?.trim()

  if (!componentName) return null
  return nuxtApp.vueApp.component(componentName) ?? null
})
const submitComponentProps = computed(() => ({
  buttonClass: props.themeWebform.buttonClass,
  buttonSize: buttonSize.value,
  disabled: submitDisabled.value,
  isLoading: props.isLoading,
  label: props.submitButtonLabel,
  loading: props.isLoading,
  submitAlign: props.themeWebform.submitAlign,
}))
const submitButtonProps = computed(() => ({
  class: props.themeWebform.buttonClass,
  disabled: submitDisabled.value,
  label: props.submitButtonLabel,
  loading: props.isLoading,
  size: buttonSize.value,
  type: 'submit' as const,
}))

defineExpose({
  // Drupal's refusals, shown on the fields they concern.
  setErrors: (errors: FormError[]) => form.value?.setErrors(errors),
})
</script>

<template>
  <UForm
    v-if="!isFormSubmitted"
    ref="form"
    :class="[props.themeWebform.formClass, layout.spacing]"
    novalidate
    :schema="schema"
    :state="state"
    :validate-on="validateOn"
    @error="emit('error', $event)"
    @keydown.capture="answeredByPointer = false"
    @pointerdown.capture="answeredByPointer = true"
    @submit="emit('submit', $event)"
  >
    <EditLink full-edit-label="Submissions" :link="editLink" :parent-uuid="parentUuid" />

    <!-- Without a stepper only the visually hidden heading is left, so the
         wrapper drops out of the layout and adds no gap above the first field. -->
    <div v-if="isWizard && currentPage" :class="stepperItems.length > 1 ? 'flex flex-col gap-4' : 'contents'">
      <!-- Steps already passed can be revisited; later ones open with Next.
           A lone step, such as a chooser before its answer reveals the rest,
           shows no progress, so the stepper waits for a second step. -->
      <template v-if="stepperItems.length > 1">
      <UStepper
        :items="stepperItems"
        :model-value="pageIndex"
        size="sm"
        @update:model-value="(index) => typeof index === 'number' && index < pageIndex && goToPage(index)"
      />
      <p aria-live="polite" class="sr-only">
        Step {{ pageIndex + 1 }} of {{ wizardPages.length }}
      </p>
      </template>
      <h2
        v-if="currentPage.title"
        ref="pageHeading"
        :class="props.themeWebform.wizardPageTitle ?? props.themeWebform.fieldGroupHeader"
        tabindex="-1"
      >
        {{ currentPage.title }}
      </h2>
      <p v-if="choiceField && !isLastPage" :class="props.themeWebform.description">
        {{ autoAdvanceNotice }}
      </p>
    </div>

    <template v-for="fieldName in orderedFieldNames" :key="fieldName">
      <template
        v-if="
          isOnCurrentPage(fieldName) &&
          shouldRenderGroupContainer(fieldName) &&
          isContainerVisible(String(fields[fieldName]?.parent ?? ''))
        "
      >
        <h2 :class="props.themeWebform.fieldGroupHeader">
          {{ fields[fieldName]?.parentTitle }}
        </h2>
        <div
          v-if="fields[fieldName]?.parentDescription"
          class="section-desc"
          v-html="trustedHtml(String(fields[fieldName]?.parentDescription ?? ''))"
        />
        <div :class="layout.fieldGroup">
          <template
            v-for="groupedFieldName in getGroupFields(
              String(fields[fieldName]?.parent ?? ''),
            )"
            :key="groupedFieldName"
          >
            <FieldRenderer
              v-if="
                !fields[groupedFieldName]?.['#tabGroup'] ||
                groupedFields[String(fields[fieldName]?.parent ?? '')]?.find(
                  (name: string) =>
                    fields[name]?.['#tabGroup'] ===
                    fields[groupedFieldName]?.['#tabGroup'],
                ) === groupedFieldName
              "
              :field="fields[groupedFieldName]!"
              :field-name="groupedFieldName"
              :fields="fields"
              :ordered-field-names="orderedFieldNames"
              :state="state"
            />
          </template>
        </div>
      </template>

      <!-- A Webform flexbox renders as one row, from its first field. -->
      <template v-else-if="isOnCurrentPage(fieldName) && shouldRenderIndividualField(fieldName) && rowOf(fieldName)">
        <div
          v-if="rowFields(rowOf(fieldName)!)[0] === fieldName"
          :class="['grid gap-x-4', layout.rowGap, rowColumns(rowOf(fieldName)!)]"
        >
          <template v-for="cell in rowCells(rowOf(fieldName)!)" :key="cell[0]">
            <FieldRenderer
              v-if="cell.length === 1"
              :field="fields[cell[0]!]!"
              :field-name="cell[0]!"
              :fields="fields"
              :ordered-field-names="orderedFieldNames"
              :state="state"
            />
            <!-- A container's fields stack in one column of the row. -->
            <div v-else class="flex flex-col gap-8">
              <FieldRenderer
                v-for="rowFieldName in cell"
                :key="rowFieldName"
                :field="fields[rowFieldName]!"
                :field-name="rowFieldName"
                :fields="fields"
                :ordered-field-names="orderedFieldNames"
                :state="state"
              />
            </div>
          </template>
        </div>
      </template>

      <template v-else-if="isOnCurrentPage(fieldName) && shouldRenderIndividualField(fieldName)">
        <FieldRenderer
          v-if="!fields[fieldName]?.['#tabGroup']"
          :field="fields[fieldName]!"
          :field-name="fieldName"
          :fields="fields"
          :ordered-field-names="orderedFieldNames"
          :state="state"
        />
      </template>
    </template>

    <FieldTurnstile
      v-if="isLastPage"
      collapse-when-inactive
      :model-value="turnstileToken"
      @update:model-value="emit('update:turnstileToken', String($event ?? ''))"
    />

    <!-- A wizard keeps Back on the left and moves forward from the right. -->
    <div v-if="isWizard" class="flex flex-wrap items-center gap-3">
      <UButton
        v-if="pageIndex > 0"
        color="neutral"
        :label="currentPage?.prevLabel || 'Back'"
        :size="buttonSize"
        variant="outline"
        @click="goToPage(pageIndex - 1)"
      />
      <div class="ms-auto">
        <UButton
          v-if="!isLastPage"
          :class="props.themeWebform.buttonClass"
          :disabled="submitDisabled"
          :label="currentPage?.nextLabel || 'Next'"
          :size="buttonSize"
          @click="nextPage"
        />
        <component
          :is="submitComponent"
          v-else-if="submitComponent"
          v-bind="submitComponentProps"
        />
        <UButton
          v-else
          v-bind="submitButtonProps"
        />
      </div>
    </div>
    <WrapDiv v-else :align="props.themeWebform.submitAlign">
      <component
        :is="submitComponent"
        v-if="submitComponent"
        v-bind="submitComponentProps"
      />
      <UButton
        v-else
        v-bind="submitButtonProps"
      />
    </WrapDiv>
    <!-- With toasts on, the toast reports a refusal instead. -->
    <p
      v-if="submissionError && themeWebform.showToasts === false"
      class="text-sm text-error"
      role="alert"
    >
      {{ submissionError }}
    </p>
  </UForm>

  <div v-else ref="confirmation" :class="themeWebform.response" tabindex="-1">
    <div class="prose" v-html="trustedHtml(webformConfirmation)" />
    <EditLink full-edit-label="Submissions" :link="editLink" :parent-uuid="parentUuid" />
  </div>
</template>
