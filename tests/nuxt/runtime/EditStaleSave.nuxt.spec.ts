import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { createError, readBody } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import EditText from '../../../layers/editorial/app/components/Edit/Text.vue'
import EditPresentation from '../../../layers/editorial/app/components/Edit/Presentation.vue'
import { pageRefreshKey } from '../../../layers/theme/app/utils/pageRefresh'
import { readContractJson } from '../../contracts/contractFiles'

const stale = 'This content has changed since you opened it. Reload the page and try again.'
const conflict = () => createError({ statusCode: 409, statusMessage: stale, data: { message: stale } })

let unregister: (() => void) | undefined

afterEach(() => {
  unregister?.()
  unregister = undefined
})

describe('a stale save', () => {
  const textTarget = { entityType: 'paragraph', entityId: '7', fieldName: 'field_text', editorMode: 'plain' as const }
  const textPath = '/api/formatted-text/paragraph/7/field_text'
  const saveButton = (wrapper: Awaited<ReturnType<typeof mountSuspended>>) => wrapper.get('button[aria-label="Save"]')

  it('sends the text\'s revision, and a second save from the same editor sends the new one', async () => {
    const posted: { revisionId?: unknown }[] = []

    unregister = registerEndpoint(textPath, { method: 'POST', handler: async (event) => {
      posted.push(await readBody(event))

      return { ok: true, revisionId: 118 + posted.length }
    } })

    const wrapper = await mountSuspended(EditText, { props: { editTarget: textTarget, sourceText: 'Hello', revisionId: 118 } })

    await saveButton(wrapper).trigger('click')
    await vi.waitFor(() => expect(wrapper.emitted('saved')).toHaveLength(1))
    await saveButton(wrapper).trigger('click')
    await vi.waitFor(() => expect(posted).toHaveLength(2))

    expect(posted.map(body => body.revisionId)).toEqual([118, 119])
  })

  it('shows Drupal\'s message and keeps what was typed', async () => {
    unregister = registerEndpoint(textPath, { method: 'POST', handler: () => { throw conflict() } })

    const wrapper = await mountSuspended(EditText, { props: { editTarget: textTarget, sourceText: 'Hello', revisionId: 118 } })

    await wrapper.get('textarea').setValue('Typed in a stale tab')
    await saveButton(wrapper).trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain(stale))

    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Typed in a stale tab')
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('refuses quick settings from a stale revision with Drupal\'s message, keeping the choices', async () => {
    const presentation = readContractJson('fixtures/paragraph-presentation.json') as { revisionId: number }
    const posted: { revisionId?: unknown }[] = []

    unregister = registerEndpoint('/api/paragraph/42/presentation', async (event) => {
      if (event.method !== 'POST') return presentation
      posted.push(await readBody(event))
      throw conflict()
    })

    const passthrough = defineComponent({ template: '<div><slot name="header" /><slot /><slot name="content" /><slot name="footer" /></div>' })
    const wrapper = await mountSuspended(EditPresentation, {
      global: {
        provide: { [pageRefreshKey]: async () => {} },
        stubs: {
          UButton: defineComponent({ props: { label: { type: String, default: '' } }, template: '<button>{{ label }}<slot /></button>' }),
          UCard: passthrough,
          UPopover: defineComponent({ emits: ['update:open'], template: '<div><button data-open @click="$emit(\'update:open\', true)" /><slot /><slot name="content" /></div>' }),
          UTooltip: passthrough,
        },
      },
      props: { action: { key: 'presentation', ariaLabel: 'Quick settings', tooltip: 'Quick settings', icon: 'i-lucide-settings', buttonClass: '', paragraphId: 42, variant: 'soft' } },
    })

    await wrapper.get('[data-open]').trigger('click')
    await flushPromises()
    wrapper.findComponent({ name: 'EditPresentationFields' }).vm.$emit('update', 'field_container', true)
    await flushPromises()
    await wrapper.findAll('button').find(button => button.text() === 'Save changes')!.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain(stale))

    expect(posted[0]?.revisionId).toBe(presentation.revisionId)
    expect(wrapper.text()).toContain(stale)
    expect(wrapper.findAll('button').find(button => button.text() === 'Save changes')).toBeDefined()
  })
})
