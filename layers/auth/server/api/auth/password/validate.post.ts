import { defineEventHandler, readBody } from 'h3'
import { readAuthLink } from '../../../utils/authLink'
import { layerAuthDrupalApiRequest } from '../../../utils/drupalApi'
import { throwStirDrupalApiError } from '../../../../../foundation/server/utils/stirDrupalApi'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    uid?: unknown
    timestamp?: unknown
    hash?: unknown
  }>(event)
  const hash = typeof body?.hash === 'string' ? body.hash.trim() : ''

  try {
    return await layerAuthDrupalApiRequest(event, '/api/auth/password/validate', {
      method: 'POST',
      body: {
        ...readAuthLink(body),
        hash,
      },
    })
  } catch (error: unknown) {
    throwStirDrupalApiError(error, 'Password reset link is invalid or expired', 400)
  }
})
