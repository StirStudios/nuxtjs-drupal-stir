<script setup lang="ts">
import type { DateTimeBlock, DateTimeDate, WebformFieldProps, WebformState } from '#stir/types'
import { CalendarDate as DateValue } from '@internationalized/date'
import DateTimeCalendar from './DateTime/Calendar.vue'
import DateTimeSelect from './DateTime/Select.vue'
import { formatWebformDateTime, generateTimeOptions, parseWebformDateLimit } from '#stir/utils/dateUtils'
import { resolveUiFieldVariant } from '#stir/utils/nuxtUiProps'

const props = defineProps<{
  field: WebformFieldProps
  fieldName: string
  state: WebformState
}>()

const {
  color: validationColor,
  highlight: validationHighlight,
  emitFormInput,
  emitFormChange,
} = useFormField()
const webform = useStirWebformTheme()
const fieldVariant = computed(() => resolveUiFieldVariant(webform.fieldVariant))
const multiple = props.field['#cardinality'] ?? 1
const minTime = String(props.field['#dateTimeMin'] ?? '10:00:00')
const maxTime = String(props.field['#dateTimeMax'] ?? '22:00:00')
const step = Number(props.field['#dateTimeStep']) || 1800
const siteTimezone =
  typeof props.field['#timezone'] === 'string'
    ? props.field['#timezone']
    : 'America/Los_Angeles'
const timeOptions = generateTimeOptions(minTime, maxTime, step)
const minDate = parseWebformDateLimit(props.field['#dateMin'])
const maxDate = parseWebformDateLimit(props.field['#dateMax'])

// Going Back to a wizard page mounts the field again with its answers stored.
// Each is in the site's timezone, so its date and time read as picked.
const stateValue = props.state[props.fieldName]
const storedValues: unknown[] = Array.isArray(stateValue) ? stateValue : []

const blocks = ref<DateTimeBlock[]>(
  Array.from({ length: multiple }, (_, i) => {
    const stored = storedValues[i]
    let date: DateTimeDate | null = null
    let start = timeOptions[0]?.value ?? '00:00'

    if (typeof stored === 'string' && stored.includes('T')) {
      const [dateStr, timeStr] = stored.split('T')

      if (!dateStr) return { date, start }
      const [y = Number.NaN, m = Number.NaN, d = Number.NaN] = dateStr
        .split('-')
        .map(Number)

      if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
        date = new DateValue(y, m, d)
      }

      const [sH, sM] = (timeStr || '').split(':')

      if (sH && sM) start = `${sH}:${sM}`
    }

    return { date, start }
  }),
)

const dateFieldLabel = (index: number) =>
  multiple > 1
    ? `${props.field['#title']} ${index + 1}`
    : String(props.field['#title'] ?? 'Date')
const timeFieldLabel = (index: number) =>
  multiple > 1 ? `Time ${index + 1}` : 'Time'
const fieldRequired = computed(() => props.field['#required'] === true)
const fieldInvalid = computed(
  () => validationColor.value === 'error' || validationHighlight.value === true,
)

watchEffect(() => {
  if (!Array.isArray(props.state[props.fieldName])) {
    props.state[props.fieldName] = []
  }

  const values: string[] = []

  blocks.value.forEach((block) => {
    if (block.date && block.start) {
      const value = formatWebformDateTime(
        block.date,
        block.start,
        siteTimezone,
      )

      if (value) values.push(value)
    }
  })

  props.state[props.fieldName] = values
})

watch(
  blocks,
  () => {
    emitFormInput()
    emitFormChange()
  },
  { deep: true },
)
</script>

<template>
  <div class="grid grid-cols-1 gap-x-4 gap-y-3 md:grid-cols-2">
    <template v-for="(block, i) in blocks" :key="i">
      <UFormField :label="dateFieldLabel(i)" :required="fieldRequired">
        <DateTimeCalendar
          v-model="block.date"
          :invalid="fieldInvalid"
          :label="dateFieldLabel(i)"
          :max-value="maxDate"
          :min-value="minDate"
          :timezone="siteTimezone"
          :variant="fieldVariant"
        />
      </UFormField>

      <UFormField :label="timeFieldLabel(i)" :required="fieldRequired">
        <DateTimeSelect
          v-model="block.start"
          :invalid="fieldInvalid"
          :items="timeOptions"
          placeholder="Select time"
          :variant="fieldVariant"
        />
      </UFormField>
    </template>
  </div>
</template>
