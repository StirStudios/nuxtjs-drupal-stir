import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WebformFieldProps, WebformStateCondition } from '../../layers/theme/app/types'
import { resolveWebformOptionsLayout } from '../../layers/webform/app/utils/webformOptionsDisplay'
import {
  clearWebformFields,
  getConditionallyDisabledFields,
} from '../../layers/webform/app/utils/webformState'

const unlessYes: WebformStateCondition = {
  state: 'disabled',
  logic: 'and',
  rules: [{ name: 'answer', selector: ':input[name="answer"]', triggers: [{ trigger: '!value', value: 'yes' }] }],
}

const radios = (extra: Partial<WebformFieldProps> = {}): WebformFieldProps => ({ '#type': 'radio', '#name': 'old', ...extra })

const fields: Record<string, WebformFieldProps> = {
  answer: { '#type': 'radio', '#name': 'answer', '#options': { yes: 'Yes', no: 'No' } },
  where: { '#type': 'select', '#name': 'where', '#options': { deck: 'Deck' }, '#conditions': [unlessYes] },
  extras: { '#type': 'checkboxes', '#name': 'extras', '#options': { a: 'A' }, '#conditions': [unlessYes] },
  fee: { '#type': 'checkboxes', '#name': 'fee', '#disabled': true, '#defaultValue': ['site'] },
}

describe('fields disabled by #states', () => {
  it('lists fields their conditions disable, never an always-#disabled one', () => {
    expect(getConditionallyDisabledFields(fields, { answer: 'no', where: 'deck', extras: ['a'], fee: ['site'] })).toEqual(['where', 'extras'])
    expect(getConditionallyDisabledFields(fields, { answer: 'yes', where: 'deck', extras: [], fee: ['site'] })).toEqual([])
  })

  it('clears them to an empty value of their shape', () => {
    const state = { answer: 'no', where: 'deck', extras: ['a'], fee: ['site'] }

    clearWebformFields(fields, state, getConditionallyDisabledFields(fields, state))

    expect(state).toEqual({ answer: 'no', where: '', extras: [], fee: ['site'] })
  })
})

describe('resolveWebformOptionsLayout', () => {
  afterEach(() => vi.restoreAllMocks())

  it('maps Webform\'s #options_display', () => {
    expect(resolveWebformOptionsLayout(radios({ '#options_display': 'side_by_side' }))).toEqual({ orientation: 'horizontal' })
    expect(resolveWebformOptionsLayout(radios({ '#options_display': 'one_column' }))).toEqual({ orientation: 'vertical' })
    expect(resolveWebformOptionsLayout(radios({ '#options_display': 'two_columns' })).columns).toContain('sm:grid-cols-2')
    expect(resolveWebformOptionsLayout(radios({ '#options_display': 'three_columns' })).columns).toContain('sm:grid-cols-3')
    expect(resolveWebformOptionsLayout(radios())).toEqual({ orientation: 'vertical' })
  })

  it('still honours the deprecated #orientation, warning once per field', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(resolveWebformOptionsLayout(radios({ '#orientation': 'horizontal' }))).toEqual({ orientation: 'horizontal' })
    resolveWebformOptionsLayout(radios({ '#orientation': 'horizontal' }))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toContain('#options_display')
  })

  it('prefers #options_display over #orientation', () => {
    expect(resolveWebformOptionsLayout(radios({ '#orientation': 'horizontal', '#options_display': 'one_column' }))).toEqual({ orientation: 'vertical' })
  })
})
