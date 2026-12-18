import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import type { WebformDefinition } from '../../../layers/theme/app/types'
import DateTimeCalendar from '../../../layers/webform/app/components/Field/DateTime/Calendar.vue'
import DateTimeSelect from '../../../layers/webform/app/components/Field/DateTime/Select.vue'
import WebformContent from '../../../layers/webform/app/components/WebformContent.vue'
import Webform from '../../../layers/webform/app/components/WebformForm.vue'

mockNuxtImport('useScriptCloudflareTurnstile', () => () => ({ onLoaded: () => {}, status: { value: 'loaded' } }))

enableAutoUnmount(afterEach)

const page = (name: string, children: Record<string, unknown>) => ({
  '#type': 'webform_wizard_page',
  '#name': name,
  '#title': name,
  children,
})

async function mountWizard(first: Record<string, unknown>) {
  const wrapper = await mountSuspended(Webform, {
    attachTo: document.body,
    props: {
      webform: {
        schemaVersion: 1,
        actions: [],
        fields: {
          one: page('one', first),
          two: page('two', { notes: { '#type': 'textarea', '#name': 'notes', '#title': 'Notes' } }),
        },
        webformConfirmation: '',
        webformConfirmationType: 'message',
        webformId: 'wizard',
        webformRedirect: null,
        webformSubmissions: null,
        webformTitle: 'Wizard',
      } as unknown as WebformDefinition,
    },
  })

  const press = async (label: string) => {
    await wrapper.findAll('button').find(button => button.text() === label)!.trigger('click')
    await flushPromises()
  }

  // Next waits for validation and the fields load lazily.
  await vi.dynamicImportSettled()
  await flushPromises()

  return { wrapper, press, state: wrapper.findComponent(WebformContent).props('state') }
}

describe('Datetime on a wizard page', () => {
  // The offset is the site's, not this machine's: the time stays as picked.
  it.each([
    { cardinality: 1, stored: ['2030-07-15T14:30:00-0400'], times: ['14:30'] },
    { cardinality: 1, stored: ['2030-01-15T10:00:00-0500'], times: ['10:00'] },
    {
      cardinality: 3,
      stored: ['2030-07-15T14:30:00-0400', '2030-01-16T21:00:00-0500'],
      times: ['14:30', '21:00', '10:00'],
    },
  ])('keeps $stored after Next and Back', async ({ cardinality, stored, times }) => {
    const { wrapper, press, state } = await mountWizard({
      starts: {
        '#type': 'datetime',
        '#name': 'starts',
        '#title': 'Starts',
        '#required': true,
        '#timezone': 'America/New_York',
        '#cardinality': cardinality,
      },
    })

    for (const [index, value] of stored.entries()) {
      const [year, month, day] = value.slice(0, 10).split('-').map(Number)

      wrapper.findAllComponents(DateTimeCalendar)[index]!.vm.$emit('update:modelValue', { year, month, day })
      wrapper.findAllComponents(DateTimeSelect)[index]!.vm.$emit('update:modelValue', times[index])
    }
    await flushPromises()
    expect(state.starts).toEqual(stored)

    await press('Next')
    await vi.waitFor(() => expect(wrapper.find('textarea[name="notes"]').exists()).toBe(true))
    await press('Back')
    await vi.waitFor(() => expect(wrapper.findAllComponents(DateTimeSelect)).toHaveLength(cardinality))

    expect(state.starts).toEqual(stored)
    expect(wrapper.findAllComponents(DateTimeCalendar).map(calendar => calendar.props('modelValue')?.toString()))
      .toEqual(Array.from({ length: cardinality }, (_, index) => stored[index]?.slice(0, 10)))
    expect(wrapper.findAllComponents(DateTimeSelect).map(select => select.props('modelValue'))).toEqual(times)
  })
})

describe('Composite on a wizard page', () => {
  it.each([
    { multiple: false, city: 'address.city' },
    { multiple: true, city: 'address.0.city' },
  ])('stops Next at an empty required part ($city)', async ({ multiple, city }) => {
    const { wrapper, press, state } = await mountWizard({
      address: {
        '#type': 'webform_address',
        '#name': 'address',
        '#title': 'Address',
        '#multiple': multiple,
        '#composite': {
          street: { '#type': 'textfield', '#name': 'street', '#title': 'Street' },
          city: { '#type': 'textfield', '#name': 'city', '#title': 'City', '#required': true, '#requiredError': 'Enter a city' },
          zip: { '#type': 'textfield', '#name': 'zip', '#title': 'Zip', '#required': true, '#requiredError': 'Enter a zip' },
        },
      },
    })
    const messages = () => wrapper.findAll('[data-slot="error"]').map(error => error.text())
    const cityInput = wrapper.get(`input[name="${city}"]`)

    await press('Next')

    // Once each, on the part and not also on the address.
    await vi.waitFor(() => expect(messages()).toEqual(['Enter a city', 'Enter a zip']))
    expect(wrapper.find('textarea[name="notes"]').exists()).toBe(false)
    expect(cityInput.attributes('aria-invalid')).toBe('true')
    await vi.waitFor(() => expect(document.activeElement).toBe(cityInput.element))

    const address = state.address as unknown
    const row = (Array.isArray(address) ? address[0] : address) as Record<string, string>

    row.city = 'Springfield'
    row.zip = '12345'
    await press('Next')

    await vi.waitFor(() => expect(wrapper.find('textarea[name="notes"]').exists()).toBe(true))
  })
})
