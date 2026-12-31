import { createError } from 'h3'
import type { LinkEditItem } from '#stir/types'
import { defineEntityFieldEditHandler, parseItemsBody } from '../../../../utils/entityFieldEdit'

// Drupal checks the address and text against the field's settings and words
// its refusals; here only the shape and size are checked.
function parseLink({ uri, title }: Record<string, unknown>): Pick<LinkEditItem, 'uri' | 'title'> {
  if (typeof uri !== 'string' || uri.length > 2048 || typeof title !== 'string' || title.length > 255) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid link.' })
  }

  return { uri, title }
}

/** Reads and saves one entity's links through Stir Tools. */
export default defineEntityFieldEditHandler({
  suffix: 'link',
  noun: 'link',
  parseBody: raw => parseItemsBody(raw, 'links', parseLink),
})
