import { defineEventHandler, readBody } from 'h3'
import { readAuthLink } from '../../utils/authLink'
import { layerAuthDrupalApiRequest } from '../../utils/drupalApi'
import { throwStirDrupalApiError } from '../../../../foundation/server/utils/stirDrupalApi'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    uid?: unknown
    timestamp?: unknown
    token?: unknown
  }>(event)
  const token = typeof body?.token === 'string' ? body.token.trim() : ''

  try {
    return await layerAuthDrupalApiRequest(event, '/api/auth/verify', {
      method: 'POST',
      forwardCookies: true,
      body: {
        ...readAuthLink(body),
        token,
      },
    })
  } catch (error: unknown) {
    throwStirDrupalApiError(error, 'Account verification failed')
  }
})
