import { defineEventHandler, readBody } from 'h3'
import { readAuthLink } from '../../../utils/authLink'
import { layerAuthDrupalApiRequest } from '../../../utils/drupalApi'
import { throwStirDrupalApiError } from '../../../../../foundation/server/utils/stirDrupalApi'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    uid?: unknown
    timestamp?: unknown
    hash?: unknown
    password?: unknown
  }>(event)
  const hash = typeof body?.hash === 'string' ? body.hash.trim() : ''
  const password = typeof body?.password === 'string' ? body.password : ''

  try {
    return await layerAuthDrupalApiRequest(event, '/api/auth/password/reset', {
      method: 'POST',
      body: {
        ...readAuthLink(body),
        hash,
        password,
      },
    })
  } catch (error: unknown) {
    throwStirDrupalApiError(error, 'Password reset failed')
  }
})
