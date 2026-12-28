<script setup lang="ts">
// A floating label for a form control. A text input or text area (`peer`)
// floats it; any other control keeps it on the border (`static`), inside a
// positioned `group` wrapper. Outline fields also draw their
// border here, leaving a gap the size of the raised label, so the label needs
// no background and reads on any surface behind the form.
const props = defineProps<{
  for?: string
  title?: string
  required?: boolean
  textarea?: boolean
  static?: boolean
}>()

const webform = useStirWebformTheme()
const notchClass = computed(() => props.static ? webform.labels.staticNotchClass : webform.labels.notchClass)
const labelClass = computed(() => props.static
  ? webform.labels.staticFloatingClass
  : props.textarea ? webform.labels.textareaFloatingClass : webform.labels.floatingClass)
</script>

<template>
  <fieldset
    v-if="notchClass.length"
    aria-hidden="true"
    :class="notchClass"
  >
    <legend :class="[webform.labels.legendClass, props.required && webform.labels.requiredClass]">
      {{ props.title }}
    </legend>
  </fieldset>
  <label
    :class="[labelClass, props.required && webform.labels.requiredClass]"
    :for="props.for"
  >
    <span class="inline-flex">{{ props.title }}</span>
  </label>
</template>
