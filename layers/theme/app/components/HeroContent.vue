<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    eyebrow?: string
    id?: number | string
    editLink?: string
    pageTitle?: string
    headerTag?: string
    subtitle?: string
    siteSlogan?: string
    heroText?: string
    hideTitle?: boolean
    isFront?: boolean
    layout?: 'background' | 'inline'
    /**
     * Drupal's edit target for the page title (`titleEdit`), which the heading
     * shows when the hero has no header of its own.
     */
    titleEdit?: unknown
  }>(),
  {
    eyebrow: '',
    id: undefined,
    editLink: undefined,
    headerTag: undefined,
    pageTitle: '',
    subtitle: '',
    siteSlogan: '',
    heroText: '',
    hideTitle: false,
    isFront: false,
    layout: 'background',
    titleEdit: undefined,
  },
)

const { canEditInline } = usePageContext()
const canEdit = computed(() => Boolean(props.id) && canEditInline(props.editLink))
const { hero: heroTheme } = useAppConfig().stirTheme

// On the front page, `hero.front.subtitle: 'below'` keeps the page title as the
// H1 and shows the authored header, or else the site slogan, beneath it.
const subtitleBelow = computed(() => props.isFront && heroTheme.front.subtitle === 'below')
const heading = computed(() =>
  subtitleBelow.value
    ? props.pageTitle.trim() || props.subtitle.trim()
    : props.subtitle.trim() || props.pageTitle.trim(),
)
const secondaryHeading = computed(() =>
  subtitleBelow.value && props.pageTitle.trim()
    ? props.subtitle.trim() || props.siteSlogan.trim()
    : '',
)
const showText = computed(() => !props.isFront || heroTheme.front.showText !== false)
const headerEditTarget = computed(() => ({
  entityType: 'paragraph',
  entityId: props.id,
  fieldName: 'field_header',
  editorMode: 'heading',
}))

// A hero usually shows the page's title; with no header of its own, editing
// the heading edits that title rather than an empty header.
const editsPageTitle = computed(() => !props.subtitle.trim() && Boolean(props.pageTitle.trim()) && Boolean(props.titleEdit))
const headingEditTarget = computed(() => editsPageTitle.value ? props.titleEdit : headerEditTarget.value)

defineSlots<{ button?(): unknown }>()
</script>

<template>
  <div
    v-if="heading || eyebrow?.trim() || canEdit"
    class="heading-group"
  >
    <ContentEyebrow :text="eyebrow" />

    <template v-if="subtitleBelow">
      <h1
        v-if="heading"
        class="heading"
        :class="[heroTheme.text.heading, { 'sr-only': hideTitle }]"
      >
        {{ heading }}
      </h1>

      <EditableRichText
        v-if="secondaryHeading || canEdit"
        :id="id"
        :edit-link="editLink"
        :edit-target="headerEditTarget"
        :text="subtitle"
        :text-source="headerTag ? `${headerTag}|${subtitle}` : subtitle"
      >
        <h2
          v-if="secondaryHeading"
          class="subtitle"
          :class="heroTheme.front.subtitleClass"
        >
          {{ secondaryHeading }}
        </h2>
      </EditableRichText>
    </template>

    <EditableRichText
      v-else-if="heading || canEdit"
      :id="id"
      :edit-link="editLink"
      :edit-target="headingEditTarget"
      :label="editsPageTitle ? 'Edit page title' : undefined"
      :text="heading"
      :text-source="editsPageTitle ? pageTitle : headerTag ? `${headerTag}|${subtitle}` : subtitle"
    >
      <h1
        v-if="heading"
        class="heading"
        :class="[heroTheme.text.heading, { 'sr-only': hideTitle }]"
      >
        {{ heading }}
      </h1>
    </EditableRichText>
  </div>

  <!-- Decorative beside the heading, which already names the page. -->
  <div v-if="isFront && heroTheme.front.logo" :aria-hidden="heading ? 'true' : undefined">
    <AppLogo :add-classes="heroTheme.front.logo" surface="dark" />
  </div>

  <EditableRichText
    v-if="showText && (heroText?.trim() || canEdit)"
    :id="id"
    classes="lead"
    :edit-link="editLink"
    :text="heroText"
  />

  <slot name="button" />
</template>
