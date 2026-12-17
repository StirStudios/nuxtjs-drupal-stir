import {
  createError,
  defineEventHandler,
  getRequestURL,
} from 'h3'
import { isStirDrupalSignedIn } from '../../../foundation/server/utils/drupalSession'
import { markStirPrivateResponse } from '../../../foundation/server/utils/stirDrupalApi'
import {
  layerAuthGetProtectedAccessSecret,
  layerAuthIsProtectedAccessAuthenticated,
} from '../utils/protectedAccess'
import {
  canonicalizeStirProtectedPath,
  isStirProtectedPath,
  normalizeStirProtectedPaths,
} from '../../shared/utils/protectedPaths'

// The page proxy serves the content behind a protected route. Gating only the
// Vue route would leave that payload fetchable directly, so the same policy is
// applied at the server boundary.
const CE_PROXY_PREFIX = '/api/drupal-ce'

type StirProtectedRoutesConfig = {
  requireLoginPaths?: unknown
  allowAuthenticatedUserBypass?: unknown
}

// Canonicalized the same way as the configured rules (case, percent-encoding,
// duplicate slashes, dot segments), so a variant such as
// /api/drupal-ce//Clients/vendors cannot dodge the match while Drupal still
// resolves it to the protected node.
const protectedRoutePathFor = (requestPath: string): string | undefined => {
  const path = canonicalizeStirProtectedPath(requestPath)

  if (path === CE_PROXY_PREFIX || path === `${CE_PROXY_PREFIX}/`) return '/'
  if (!path.startsWith(`${CE_PROXY_PREFIX}/`)) return undefined

  return path.slice(CE_PROXY_PREFIX.length)
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const protectedRoutes = (config.stirProtectedRoutes
    && typeof config.stirProtectedRoutes === 'object'
    ? config.stirProtectedRoutes
    : {}) as StirProtectedRoutesConfig
  const protectedPaths = normalizeStirProtectedPaths(
    protectedRoutes.requireLoginPaths,
  )

  if (protectedPaths.length === 0) return

  const routePath = protectedRoutePathFor(getRequestURL(event).pathname)

  if (!routePath || !isStirProtectedPath(routePath, protectedPaths)) return

  markStirPrivateResponse(event)

  const secret = layerAuthGetProtectedAccessSecret()

  if (secret && await layerAuthIsProtectedAccessAuthenticated(event, secret)) {
    return
  }

  // This gate exists for content Drupal still serves anonymously, so a cookie
  // of the right shape must not open it: Drupal has to confirm the session.
  if (
    protectedRoutes.allowAuthenticatedUserBypass !== false
    && await isStirDrupalSignedIn(event)
  ) {
    return
  }

  throw createError({
    statusCode: 403,
    statusMessage: 'Protected content requires access',
  })
})
