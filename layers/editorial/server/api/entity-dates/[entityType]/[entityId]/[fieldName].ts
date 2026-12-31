import { createError } from 'h3'
import type { DateEditItem } from '#stir/types'
import { defineEntityFieldEditHandler, parseItemsBody } from '../../../../utils/entityFieldEdit'

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/

function parseDate({ start, end, allDay, timezone }: Record<string, unknown>): DateEditItem {
  if (
    typeof start !== 'string' || !LOCAL_TIME.test(start)
    || typeof end !== 'string' || !LOCAL_TIME.test(end)
    || typeof allDay !== 'boolean'
    || (timezone !== undefined && (typeof timezone !== 'string' || timezone.length > 64))
  ) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid date.' })
  }

  return { start, end, allDay, ...(timezone ? { timezone } : {}) }
}

/** Reads and saves one entity's one-off dates through Stir Tools. */
export default defineEntityFieldEditHandler({
  suffix: 'dates',
  noun: 'dates',
  parseBody: raw => parseItemsBody(raw, 'dates', parseDate),
})
