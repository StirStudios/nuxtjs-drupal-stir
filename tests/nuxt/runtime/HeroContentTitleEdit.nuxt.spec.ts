import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import HeroContent from '../../../layers/theme/app/components/HeroContent.vue'

// Records what the heading's editor would edit.
const EditableRichText = defineComponent({
  props: { editTarget: Object, textSource: String, label: String },
  setup: (props, { slots }) => () => h('div', {
    'data-test': 'editable',
    'data-field': (props.editTarget as { fieldName?: string } | undefined)?.fieldName,
    'data-source': props.textSource,
    'data-label': props.label,
  }, slots.default?.()),
})

const titleEdit = { entityType: 'node', entityId: 21, fieldName: 'title', editorMode: 'plain' }
const mount = (subtitle: string) => mountSuspended(HeroContent, {
  props: { id: 218, pageTitle: 'Podcast', subtitle, titleEdit },
  global: { stubs: { EditableRichText, ContentEyebrow: true } },
})

describe('hero heading quick edit', () => {
  it('edits the page title when the hero shows it in place of its own header', async () => {
    const editor = (await mount('')).get('[data-test="editable"]')

    expect(editor.attributes('data-field')).toBe('title')
    expect(editor.attributes('data-source')).toBe('Podcast')
    expect(editor.attributes('data-label')).toBe('Edit page title')
  })

  it('edits the hero\'s own header when it has one', async () => {
    const editor = (await mount('Season two')).get('[data-test="editable"]')

    expect(editor.attributes('data-field')).toBe('field_header')
    expect(editor.attributes('data-source')).toBe('Season two')
  })
})
