import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { createError, readBody } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import EditText from '../../../layers/editorial/app/components/Edit/Text.vue'
import { useSavedToast } from '../../../layers/editorial/app/composables/useSavedToast'
import { editClickSelector, holdEditClicks } from '../../../layers/editorial/app/utils/heldEditClick'
import { pageRefreshKey } from '../../../layers/theme/app/utils/pageRefresh'

const path = '/api/formatted-text/paragraph/7/field_header'
const stale = 'This content has changed since you opened it. Reload the page and try again.'
const conflict = () => createError({ statusCode: 409, statusMessage: stale, data: { message: stale } })
const refresh = vi.fn(async () => {})

type Posted = { text: string, revisionId?: number }
type Saved = [value: string, refocus: boolean, afterRefresh: () => void]

let wrapper: Awaited<ReturnType<typeof mountSuspended>> | undefined
let unregister: (() => void) | undefined

function answer(reply: (body: Posted, call: number) => unknown): Posted[] {
  const posted: Posted[] = []

  unregister = registerEndpoint(path, { method: 'POST', handler: async (event) => {
    const body = await readBody(event) as Posted

    posted.push(body)
    return reply(body, posted.length)
  } })

  return posted
}

async function open() {
  wrapper = await mountSuspended(EditText, {
    attachTo: document.body,
    global: { provide: { [pageRefreshKey]: refresh } },
    props: {
      editTarget: { entityType: 'paragraph', entityId: '7', fieldName: 'field_header', editorMode: 'heading' },
      revisionId: 10,
      sourceText: 'h3|Founded',
    },
  })
  const field = wrapper.get('textarea')

  // The field takes focus itself, a moment after it opens.
  await vi.waitFor(() => expect(document.activeElement).toBe(field.element))
  return { wrapper, field }
}

// The browser's own order: focus moves on, then the field hears about it.
async function clickAway(field: { element: Element }) {
  (field.element as HTMLTextAreaElement).blur()
  await flushPromises()
}

const toasts = () => useToast().toasts.value
const savedArgs = (from: NonNullable<typeof wrapper>) => from.emitted('saved')![0] as Saved
const lastToast = () => toasts().at(-1)

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  unregister?.()
  unregister = undefined
  useToast().clear()
  refresh.mockClear()
  document.body.innerHTML = ''
})

describe('a short field', () => {
  it('has no Save or Cancel button and says which keys do that', async () => {
    const { wrapper, field } = await open()

    expect(wrapper.findAll('button')).toHaveLength(0)
    expect(wrapper.get(`[id="${field.attributes('aria-describedby')}"]`).text()).toBe('Press Enter to save or Escape to cancel.')
  })

  it('saves when the editor clicks away, and leaves focus where they clicked', async () => {
    const posted = answer(() => ({ ok: true, revisionId: 11 }))
    const { wrapper, field } = await open()

    await field.setValue('Opened')
    await clickAway(field)
    await vi.waitFor(() => expect(wrapper.emitted('saved')).toHaveLength(1))

    expect(posted).toEqual([{ text: 'h3|Opened', revisionId: 10 }])
    expect(savedArgs(wrapper).slice(0, 2)).toEqual(['Opened', false])
    savedArgs(wrapper)[2]()
  })

  it('closes without a save when nothing changed', async () => {
    const posted = answer(() => ({ ok: true }))
    const { wrapper, field } = await open()

    await clickAway(field)
    await vi.waitFor(() => expect(wrapper.emitted('cancel')).toEqual([[false]]))
    expect(posted).toHaveLength(0)
  })

  it('cancels with Escape and does not save as the field goes', async () => {
    const posted = answer(() => ({ ok: true }))
    const { wrapper, field } = await open()

    await field.setValue('Opened')
    await field.trigger('keydown', { key: 'Escape' })
    await clickAway(field)

    expect(wrapper.emitted('cancel')).toEqual([[true]])
    expect(posted).toHaveLength(0)
  })

  it('keeps what was typed when a save after clicking away fails', async () => {
    answer(() => { throw conflict() })
    const { wrapper, field } = await open()

    await field.setValue('Opened')
    await clickAway(field)
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toBe(stale))

    expect((field.element as HTMLTextAreaElement).value).toBe('Opened')
    expect(wrapper.emitted('saved')).toBeUndefined()
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('shows what was typed in a message when the editor has left the page', async () => {
    let fail = () => {}

    const posted = answer(() => new Promise((_resolve, reject) => { fail = () => reject(conflict()) }))
    const { wrapper: opened, field } = await open()

    await field.setValue('Opened')
    await clickAway(field)
    await vi.waitFor(() => expect(posted).toHaveLength(1))
    opened.unmount()
    fail()
    wrapper = undefined
    await vi.waitFor(() => expect(lastToast()?.title).toBe('Not saved'))

    expect(lastToast()).toMatchObject({ duration: 0, description: `${stale} You typed: “Opened”` })
  })

  it('does not save by itself while another editor is open, whose text the refresh would lose', async () => {
    const posted = answer(() => ({ ok: true }))
    const { wrapper, field } = await open()

    document.body.insertAdjacentHTML('beforeend', '<div class="admin-ui-panel"></div>')
    await field.setValue('Opened')
    await clickAway(field)

    expect(posted).toHaveLength(0)
    expect(wrapper.get('p').classes()).not.toContain('sr-only')
  })
})

describe('undo', () => {
  async function saveAndGetUndo(reply: Parameters<typeof answer>[0]) {
    const posted = answer(reply)
    const { wrapper, field } = await open()

    await field.setValue('Opened')
    await field.trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() => expect(wrapper.emitted('saved')).toHaveLength(1))
    expect(lastToast()?.title).not.toBe('Saved')
    savedArgs(wrapper)[2]()
    await vi.waitFor(() => expect(lastToast()?.title).toBe('Saved'))

    return { posted, undo: lastToast()!.actions![0]!.onClick as (event: MouseEvent) => void }
  }

  it('puts back the stored value, level included, from the revision the save made', async () => {
    const { posted, undo } = await saveAndGetUndo((_body, call) => ({ ok: true, revisionId: 10 + call }))

    undo(new MouseEvent('click'))
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(posted[1]).toEqual({ text: 'h3|Founded', revisionId: 11 })
  })

  it('leaves someone else\'s later change alone and says so', async () => {
    const { undo } = await saveAndGetUndo((_body, call) => {
      if (call > 1) throw conflict()
      return { ok: true, revisionId: 11 }
    })

    undo(new MouseEvent('click'))
    await vi.waitFor(() => expect(lastToast()).toMatchObject({ title: 'Not undone', description: stale }))
    expect(refresh).not.toHaveBeenCalled()
  })

  it('offers no Undo without an old value to put back', async () => {
    await mountSuspended({ setup: () => { useSavedToast().saved(); return () => null } })
    await vi.waitFor(() => expect(lastToast()?.title).toBe('Saved'))
    expect(lastToast()?.actions).toEqual([])
  })
})

describe('a click on another edit control during a save', () => {
  const page = `
    <div class="admin-ui-click-edit" data-stir-edit="a"><p>Text <a href="#x">link</a></p><div data-admin-ui-controls><button aria-label="Edit text"></button></div></div>
    <div data-admin-ui-controls><button data-edit-action="media::x"></button></div>
    <button id="plain"></button>`

  it('waits for the redrawn page, then opens what was clicked', async () => {
    document.body.innerHTML = page
    const release = holdEditClicks()
    const early = vi.fn()

    document.querySelector('p')!.addEventListener('click', early)
    document.querySelector('p')!.click()
    expect(early).not.toHaveBeenCalled()

    document.body.innerHTML = page
    const opened = vi.fn()

    document.querySelector('[aria-label="Edit text"]')!.addEventListener('click', opened)
    await release()
    expect(opened).toHaveBeenCalledTimes(1)
  })

  it('leaves links and other buttons alone', () => {
    document.body.innerHTML = page
    expect(editClickSelector(document.querySelector('a'))).toBeNull()
    expect(editClickSelector(document.querySelector('#plain'))).toBeNull()
    expect(editClickSelector(document.querySelector('[data-edit-action]'))).toBe('[data-edit-action="media\\:\\:x"]')
  })
})
