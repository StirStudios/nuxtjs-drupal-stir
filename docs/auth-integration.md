# Auth Integration Guide

This layer is designed to work with `stir_account` on Drupal and keeps a single auth source of truth at `/api/auth/session`.

## Routes (Nuxt)

- `/auth/login`
- `/auth/logout`
- `/auth/register`
- `/auth/password/request`
- `/auth/password/reset`
- `/auth/verify`
- `/auth/protected` (optional password-only route gate)

## Backend endpoints expected

Core webform submission is intentionally independent from the auth layer. It
uses the shared Drupal server utilities to fetch `/session/token` directly
before forwarding submissions to Drupal.

From `stir_account`:

- `GET /api/auth/session`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/register`
- `GET /api/auth/register-policy`
- `POST /api/auth/password/request`
- `POST /api/auth/password/validate`
- `POST /api/auth/password/reset`
- `POST /api/auth/verify`
- `POST /api/auth/verify/resend`

## Source of truth

- UI auth state must always come from `GET /api/auth/session`.
- Do not maintain parallel client auth stores that can drift from server session state.

## Authenticated rendering and navigation

An HTML request carrying a Drupal session cookie is always answered with
`Cache-Control: private, no-store`. The layer then asks Drupal's
`GET /api/auth/session` whether the visitor is signed in:

- signed in, or no clear answer (Drupal unreachable, no `stir_account`): the
  page renders in the browser (`event.context.nuxt.noSSR = true`);
- signed out: the page renders on the server as for anyone else. The cookie may
  be expired, or belong to another site on a parent domain. The layer never
  deletes it, and passes on Drupal's own removal of a dead one.

This keeps authenticated Drupal output out of shared SSR caches; it does not
turn internal Nuxt links into document navigations.

Nuxt client navigation follows the framework's native Suspense contract:

- awaited `useAsyncData`/`useFetch` blocks navigation and retains the current
  page until the destination resolves;
- `useLazyAsyncData`, `useLazyFetch`, or `lazy: true` commits the destination
  immediately, so the destination must render a localized pending state;
- the SPA loading template is only the initial document fallback for a
  client-rendered response and cannot retain a previous in-memory page.

Page-owned layout, page classes and editor target indexes use the ref returned
by that component's `fetchPage()`. Pass it to `usePageContext(page)` to resolve
context from the same payload. Calling `usePageContext()` without an argument
continues to use the shared current Drupal page, which switches only when the
destination page is on screen (`useDrupalPage`).

Shared UI outside the page needs no guard of its own. There, `useRoute()` and
`useStirDrupalCe().getPage()` both keep the outgoing page while the destination
loads and change together when it is on screen. Read them directly; do not copy
them into local state or wait for `page:start`, `page:finish` or
`page:loading:end`, which would draw a frame of one page with the other's data.
Use Nuxt's `useLoadingIndicator()` to show that a navigation is in progress.

Choose blocking versus lazy data per experience. Do not globally convert
authenticated data to lazy loading, and do not cache session-bearing responses
as a substitute for slow Drupal endpoints.

## Cookie-authenticated CSRF

The shared Nitro Drupal client automatically fetches `/session/token` with the
forwarded Drupal session cookie and attaches `X-CSRF-Token` to non-GET Drupal
requests whenever that cookie is present. Auth/account route handlers should use
`layerAuthDrupalApiRequest()` rather than implementing token forwarding locally.

This matches `stir_account` protection for logout, account settings, email,
password, and cancellation mutations. Public login, registration, verification,
and reset-token workflows do not depend on ambient authenticated authority and
remain available without a pre-existing session token.

## Turnstile

- Auth forms can include Turnstile tokens.
- Server-side validation belongs in Drupal (`stir_turnstile` + consuming modules).
- Turnstile tokens are single-use and Drupal spends one on every attempt. The
  auth composables clear their token after each submission, which makes
  `FieldTurnstile` request a fresh one; custom forms should do the same.
- Submit handlers read the token with `awaitTurnstileToken(token)` rather than
  sending `token.value`. A visitor who presses submit before the check has
  finished, or retries straight after a failure, would otherwise send an empty
  token. It waits for Cloudflare's own signals: the token, an error or
  unsolved challenge, or the script failing to load (usually a content
  blocker), with a 30 s cap for a check that reports nothing. On failure it
  throws `TurnstileTokenError`, whose message tells the visitor what to do.
  Keep submit buttons enabled; the wait replaces disabling them.
- The local `/auth/protected` password gate verifies Turnstile in Nuxt before
  comparing the configured password. `TURNSTILE_KEY` and `TURNSTILE_SECRET`
  are therefore required whenever `PROTECTED_PASSWORD` is enabled.
- Protected-access cookies are signed with `PROTECTED_PASSWORD`; rotating the
  password immediately invalidates existing protected sessions.
- SSR responses for configured protected routes and authentication pages are
  marked `private, no-store`; do not override that policy in Varnish or at the
  edge.

## Recommended rate limits (Drupal Flood)

Use Flood API limits in `stir_account` even when Turnstile is enabled.

Suggested defaults:

- Login: `10 attempts / 15 minutes` per identifier+IP, `30 attempts / 15 minutes` per IP.
- Register: `5 attempts / 60 minutes` per IP.
- Password request: `5 attempts / 60 minutes` per identifier+IP, `20 attempts / 60 minutes` per IP.
- Verify: `20 attempts / 60 minutes` per IP.

Return `429` JSON responses when limits are exceeded.

## Local protected-page rate limiting

The local protected-password gate atomically reserves an attempt **before**
Turnstile/password validation. The default `rate-limiter-flexible` memory limiter
supports one Node process, using the existing configured attempt/window limits.
Successful login clears the identifier's window. Concurrent failed attempts can
no longer overwrite one another. A failed atomic backend returns a safe 503;
a consumed limit returns 429 with `Retry-After`.

For multiple workers, serverless instances or restart-persistent enforcement,
use a shared atomic limiter or enforce the equivalent policy at a trusted edge.
Plain Nitro `getItem`/`setItem` storage is not an atomic limiter. A consumer Nitro
plugin can set `event.context.stirProtectedRateLimiter` on each request to one
shared adapter implementing `consume(key): Promise<unknown>` and
`delete(key): Promise<unknown>`. `consume` must atomically reserve an attempt and
reject exhausted requests with a finite numeric `msBeforeNext`; reject backend
failures with an Error. A configured `RateLimiterRedis` instance from
`rate-limiter-flexible` implements this interface. Use the same points/duration
as `protectedRateLimit.maxAttempts`/`windowSeconds`, a deployment-specific key
prefix, and a persistent store. Do not use a non-atomic adapter or silently fall
back to per-worker memory on backend failure. No Redis service is required for
a single-process deployment.

Keys contain a SHA-256 hash of the resolved client identifier. The old separate
check/record helpers and best-effort Nitro storage contract were internal to
the protected-login route; consumers should use the atomic adapter seam above.
A read-only scan of the client sites (2026-09-06) found no callers
of those old helpers.

`PROTECTED_RATE_LIMIT_TRUST_PROXY` defaults to `false`. Enable it only behind a
trusted ingress. The visitor address then comes from `X-Real-IP`, or else the
last `X-Forwarded-For` entry, which the ingress wrote or appended. The first
entry is never used, because an ingress that appends leaves it under the
visitor's control.

## Deployment notes

- Keep auth and Drupal hosts on cookie-compatible domains.
- In local mismatched-host development (for example `127.0.0.1` vs custom domain), Drupal session cookies may be rejected by the browser.
- Prefer running local domains that match cookie domain expectations to avoid auth false-negatives.
