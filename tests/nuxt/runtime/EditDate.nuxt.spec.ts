import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import EditDate from '../../../layers/editorial/app/components/Edit/Date.vue'

const target = { entityType: 'node', entityId: '7', fieldName: 'field_when', editorMode: 'date', recurring: false } as const

describe('Edit/Date', () => {
  it('loads local times as they are and sends every date back, all-day and open-ended included', async () => {
    const posted: unknown[] = []
    const contract = {
      ok: true,
      revisionId: 9,
      cardinality: -1,
      required: false,
      recurring: false,
      timezone: 'America/Los_Angeles',
      items: [
        { start: '2026-11-05T19:00', end: '2026-11-05T21:00', allDay: false, timezone: 'America/Los_Angeles' },
        { start: '2026-12-01T00:00', end: '2026-12-01T00:00', allDay: true, timezone: 'America/Los_Angeles' },
      ],
    }

    registerEndpoint('/api/entity-dates/node/7/field_when', { method: 'GET', handler: () => contract })
    registerEndpoint('/api/entity-dates/node/7/field_when', {
      method: 'POST',
      handler: async (event) => {
        const { readBody } = await import('h3')

        posted.push(await readBody(event))
        return contract
      },
    })

    const wrapper = await mountSuspended(EditDate, { props: { editTarget: target } })

    await new Promise(resolve => setTimeout(resolve, 50))
    const vm = wrapper.vm as unknown as { rows: { start: string, end: string, allDay: boolean }[], save: () => Promise<void> }

    expect(vm.rows).toMatchObject([
      { start: '2026-11-05T19:00', end: '2026-11-05T21:00', allDay: false },
      { start: '2026-12-01', end: '', allDay: true },
    ])

    vm.rows[0]!.end = ''
    await vm.save()

    expect(posted).toEqual([{
      revisionId: 9,
      items: [
        { start: '2026-11-05T19:00', end: '2026-11-05T19:00', allDay: false, timezone: 'America/Los_Angeles' },
        { start: '2026-12-01T00:00', end: '2026-12-01T00:00', allDay: true, timezone: 'America/Los_Angeles' },
      ],
    }])
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })
})
