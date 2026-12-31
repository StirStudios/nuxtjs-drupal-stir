import { defineEventHandler } from 'h3'
import { saveTextToDrupal } from '../../../../utils/paragraphTextApi'
import { buildFormattedTextPath, parseFormattedTextRouteTarget } from '../../../../utils/formattedTextApi'

export default defineEventHandler(async (event) => {
  assertStirSameOrigin(event)

  const target = parseFormattedTextRouteTarget(event.context.params)

  return saveTextToDrupal(event, ceApiEndpoint => buildFormattedTextPath(ceApiEndpoint, target), 'Failed to save formatted text.')
})
