import { describe, expect, it } from 'vitest'
import {
  buildParagraphItemOrderPath,
  createUpstreamParagraphItemOrderError,
} from '../../layers/editorial/server/utils/paragraphItemOrderApi'

describe('editorial item order API policy', () => {
  it('builds the Drupal CE item order endpoint', () => {
    expect(buildParagraphItemOrderPath('/ce-api', 42)).toBe(
      '/ce-api/stir-layout-builder/paragraph/42/item-order',
    )
  })

  it('passes Drupal\'s own wording for a changed or invalid list', () => {
    const message = 'This list has changed since you opened it. Reload the page and try again.'

    expect(createUpstreamParagraphItemOrderError({ statusCode: 409, data: { ok: false, message } }, 'Save failed.'))
      .toMatchObject({ statusCode: 409, statusMessage: message })
    expect(createUpstreamParagraphItemOrderError({ statusCode: 400, data: { message: 'Unknown item.' } }, 'Save failed.'))
      .toMatchObject({ statusCode: 400, statusMessage: 'Unknown item.' })
  })

  it('keeps its own wording for access and server failures', () => {
    expect(createUpstreamParagraphItemOrderError({ statusCode: 403, data: { message: 'Denied by policy x' } }, 'Save failed.'))
      .toMatchObject({ statusCode: 403, statusMessage: 'Save failed.' })
    expect(createUpstreamParagraphItemOrderError({ statusCode: 500 }, 'Save failed.'))
      .toMatchObject({ statusCode: 502, statusMessage: 'Save failed.' })
  })
})
