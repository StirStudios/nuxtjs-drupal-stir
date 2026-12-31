import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import EditLinkField from '../../../layers/editorial/app/components/Edit/LinkField.vue'

const target = { entityType: 'paragraph', entityId: '12', fieldName: 'field_link', editorMode: 'link', titleMode: 'optional', linkType: 'both' } as const

type Vm = {
  rows: { title: string, address?: { uri: string, label: string } }[]
  save: () => Promise<void>
  useTyped: (row: Vm['rows'][number], typed: string) => void
}

function contract(items: { uri: string, title: string, label: string }[], titleMode = 'optional') {
  return { ok: true, revisionId: 4, cardinality: 1, required: false, titleMode, linkType: 'both', items }
}

async function mountWith(answer: ReturnType<typeof contract>, fieldName: string, props: Record<string, unknown> = {}) {
  const posted: unknown[] = []
  const path = `/api/entity-links/paragraph/12/${fieldName}`

  registerEndpoint(path, { method: 'GET', handler: () => answer })
  registerEndpoint(path, {
    method: 'POST',
    handler: async (event) => {
      const { readBody } = await import('h3')

      posted.push(await readBody(event))
      return answer
    },
  })

  const wrapper = await mountSuspended(EditLinkField, { props: { editTarget: { ...target, fieldName }, ...props } })

  await new Promise(resolve => setTimeout(resolve, 50))
  return { wrapper, posted, vm: wrapper.vm as unknown as Vm }
}

describe('Edit/LinkField', () => {
  it('sends an untouched address back unchanged with the new text', async () => {
    const { wrapper, posted, vm } = await mountWith(
      contract([{ uri: 'entity:node/3', title: 'Read more', label: 'About us' }]),
      'field_a',
    )

    expect(vm.rows[0]).toMatchObject({ title: 'Read more', address: { uri: 'entity:node/3', label: 'About us' } })
    vm.rows[0]!.title = '  Our story '
    await vm.save()

    expect(posted).toEqual([{ revisionId: 4, items: [{ uri: 'entity:node/3', title: 'Our story' }] }])
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('sends a typed address as it is, and leaves an empty row out to clear the link', async () => {
    const { posted, vm } = await mountWith(contract([]), 'field_b')

    vm.useTyped(vm.rows[0]!, ' /contact ')
    await vm.save()
    vm.rows[0]!.address = undefined
    await vm.save()

    expect(posted).toEqual([
      { revisionId: 4, items: [{ uri: '/contact', title: '' }] },
      { revisionId: 4, items: [] },
    ])
  })

  it('offers only the text for a button that shows a file, and no text when the field takes none', async () => {
    const textOnly = await mountWith(contract([{ uri: 'entity:node/3', title: 'Brochure', label: 'About' }]), 'field_c', { textOnly: true })

    expect(textOnly.wrapper.text()).toContain('only its text is changed here')
    expect(textOnly.wrapper.findAll('label').map(label => label.text())).toEqual(['Text'])

    const noText = await mountWith(contract([{ uri: 'entity:node/3', title: '', label: 'About' }], 'disabled'), 'field_d')

    expect(noText.wrapper.findAll('label').map(label => label.text())).toEqual(['Link'])
  })

  it('closes an open list on Escape before the panel', async () => {
    const { wrapper } = await mountWith(contract([]), 'field_e')
    const input = wrapper.get('input')

    input.element.setAttribute('aria-expanded', 'true')
    await input.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('cancel')).toBeUndefined()

    input.element.setAttribute('aria-expanded', 'false')
    await input.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })
})
