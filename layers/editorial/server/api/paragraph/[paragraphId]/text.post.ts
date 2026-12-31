import { defineEventHandler } from 'h3'
import { buildParagraphTextPath, parseParagraphId, saveTextToDrupal } from '../../../utils/paragraphTextApi'

export default defineEventHandler(async (event) => {
  assertStirSameOrigin(event)

  const paragraphId = parseParagraphId(event.context.params?.paragraphId)

  return saveTextToDrupal(event, ceApiEndpoint => buildParagraphTextPath(ceApiEndpoint, paragraphId), 'Failed to save paragraph text.')
})
