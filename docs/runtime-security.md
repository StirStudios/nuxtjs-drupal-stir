# Runtime Security and Proxy Configuration

This layer keeps browser-facing Drupal configuration separate from server-only
credentials. All values below are runtime-safe defaults unless a deployment
explicitly overrides them.

## Drupal Origins and API Keys

- `DRUPAL_URL` is the Drupal origin used by browser and Nitro requests,
  including `drupalBaseUrl`, `menuBaseUrl`, sitemap sources, and custom server
  calls.
- `DRUPAL_API_KEY` is server-only. Automatic injection is restricted to the
  internal `/api/drupal-ce/*` and `/api/menu/*` proxies. Custom auth, account,
  paragraph, CSRF, and webform calls attach the key explicitly.
- `DRUPAL_REQUEST_TIMEOUT_MS` controls custom Nitro-to-Drupal requests and
  defaults to `10000`.
- `DRUPAL_SESSION_COOKIE_NAMES` is an optional comma-separated server-only
  allowlist for sites that override Drupal's normal session cookie name.

The Drupal CE settings (`runtimeConfig.public.drupalCe`) also take deployment-time public runtime overrides:

- `NUXT_PUBLIC_DRUPAL_CE_DRUPAL_BASE_URL`
- `NUXT_PUBLIC_DRUPAL_CE_SERVER_DRUPAL_BASE_URL`
- `NUXT_PUBLIC_DRUPAL_CE_MENU_BASE_URL`
- `NUXT_PUBLIC_DRUPAL_CE_CE_API_ENDPOINT`

Use these only when a built deployment must change the corresponding
URL or endpoint. The fleet env schema sets none of them. Menus are fetched through the CE API endpoint by default
(`/ce-api/api/menu_items/<name>`), where Lupus Decoupled keeps menu links
relative; setting `NUXT_PUBLIC_DRUPAL_CE_MENU_BASE_URL` to the plain Drupal
origin brings back absolute frontend URLs in the menu payload. All Drupal CE URL and endpoint overrides are serialized
into public runtime config, including `SERVER_DRUPAL_BASE_URL`; do not use
credentials, secret-only hostnames, or other sensitive topology in these
values.

Only Drupal session cookies matching the standard `SESS*` or `SSESS*` naming
contract, or an explicit `DRUPAL_SESSION_COOKIE_NAMES` entry, are forwarded
upstream or returned to the browser. Responses involving a Drupal session are
marked `private, no-store, max-age=0`. Expected Drupal
4xx contract messages are preserved for form feedback; upstream 5xx details are
replaced with a generic message.

The layer-owned `/api/drupal-ce` and `/api/menu` handlers keep a stable public
proxy contract while filtering cookies through H3's
proxy request and response hooks. Downstream applications do not need a new
route or compatibility configuration. Proxy paths stay confined to the
configured CE/menu endpoints, forwarding headers are removed, and upstream
redirects are returned without following them with server credentials.

Cookie-authenticated account mutations and paragraph updates enforce the
`NUXT_SITE_URL` origin at the Nuxt boundary. Browser requests must provide a matching
`Origin`/`Referer` or a browser-generated `Sec-Fetch-Site: same-origin` signal.
Public login, registration, password-request, and Webform routes keep their
existing Turnstile/token contracts.

Non-`GET` requests through `/api/drupal-ce` enforce the same origin policy.
The proxy fronts the same Drupal paths as the dedicated editorial routes, so
without this it could be used to reach them while skipping their guard. Reads
are unaffected. Drupal independently enforces `_entity_access` and
`_csrf_request_header_token` on those routes.

Editorial paragraph and formatted-text routes call Drupal directly through the
shared request primitive rather than looping back through the Nitro CE proxy.
Cookie forwarding, CSRF, upstream redirect rejection and error normalization
are unchanged; the saved hop is one internal request per edit.

Drupal `stir_account` Flood limits use Symfony's resolved client IP. To avoid
collapsing all visitors onto the Nitro proxy address, auth/account calls
forward one normalized visitor IP. Both parts are on by default; a site turns
either off with `false`:

- `DRUPAL_FORWARD_CLIENT_IP=false` (runtime:
  `NUXT_DRUPAL_CLIENT_IP_FORWARDING_ENABLED=false`) forwards no address.
- `DRUPAL_TRUST_PROXY=false` (runtime:
  `NUXT_DRUPAL_CLIENT_IP_FORWARDING_TRUST_PROXY=false`) ignores `X-Real-IP` and
  `X-Forwarded-For` and forwards the socket address instead.

**Trusting the proxy headers is safe only when the server in front of Nuxt
overwrites them.** The default assumes nginx (or another ingress) sets
`X-Real-IP` from the address it saw. If Nuxt is reached directly, or the
hosting's proxy passes those headers through unchanged, a visitor can choose
the address Drupal sees and dodge its per-IP limits: set
`DRUPAL_TRUST_PROXY=false` there. The raw inbound `X-Forwarded-For` header is
never copied as-is, and with no usable address nothing is forwarded.

Symfony/Drupal must trust only the Nuxt proxy address before it consumes the
forwarded header.

While forwarding is off, Drupal's `stir_account` skips its per-IP auth
flood buckets rather than pooling every visitor onto the proxy address, where
one attacker exhausting the login IP limit would lock out the whole site.
Per-identifier limits and Turnstile still apply. Once Drupal receives the
forwarded address, turn on "Drupal receives the real visitor IP"
(`flood_client_ip_trusted`) on the Stir Account settings form to restore per-IP
limits. Drupal reports a status warning while it is off.

## Protected-Page Access

Production protected-page access requires all of:

- `PROTECTED_PASSWORD`
- `TURNSTILE_KEY`
- `TURNSTILE_SECRET`

The password signs the short-lived protected-access cookie and is never exposed
to the browser. Rotating `PROTECTED_PASSWORD` immediately invalidates existing
protected-access cookies.

The gate is enforced at the server boundary as well as on the route. Gating
only the Vue route would leave the page payload fetchable directly from
`/api/drupal-ce/<path>`, so a server middleware applies the same policy to that
proxy: a request for a configured protected path must carry a valid
protected-access cookie, or a Drupal session when
`protectedRoutes.allowAuthenticatedUserBypass` is enabled, and is answered with
`403` otherwise. The bypass calls Drupal's `/api/auth/session` to confirm the
session is actually authenticated rather than trusting the shape of the
session cookie's name, since this gate exists specifically for content Drupal
still serves anonymously. `protectedRoutes.requireLoginPaths` stays the single
authoring surface in `app.config.ts`; it is mirrored into runtime config at
build time because Nitro cannot read app config at runtime, and the mirror
reads every extended layer's `app.config.ts` (not just the consuming
project's), so a shared layer can also configure protected paths. Downstream
applications need no new configuration.

Protected-page access remains a Nuxt-local gate, not Drupal access control. It
hides content that Drupal itself still serves anonymously, so anything that
must not reach an anonymous visitor belongs behind Drupal's own entity access
rather than this password.

Configured protected routes and authentication pages emit
`Cache-Control: private, no-store, max-age=0` during SSR. CDN, reverse-proxy,
and browser caches must honor that header; protected HTML must never be cached
or served from a shared Varnish/edge object.

Failed protected-login attempts use Nitro's `cache` storage with these defaults:

| Variable | Default | Purpose |
| --- | ---: | --- |
| `PROTECTED_RATE_LIMIT_ENABLED` | `true` | Enables the application limiter |
| `PROTECTED_RATE_LIMIT_MAX_ATTEMPTS` | `5` | Failures allowed per client window |
| `PROTECTED_RATE_LIMIT_WINDOW_SECONDS` | `900` | Window and storage TTL |
| `PROTECTED_RATE_LIMIT_TRUST_PROXY` | `false` | Allows `X-Forwarded-For` IP resolution |

The Nitro limiter is best-effort. Shared `cache` storage provides cross-worker
visibility, but its read/modify/write counter is not atomic and rate limiting
fails open when storage is unavailable. Production must independently enforce
a persistent, atomic or provider-native edge limit on
`POST /api/auth/protected` using a trusted client-IP boundary.

Leave `PROTECTED_RATE_LIMIT_TRUST_PROXY=false` unless the application is behind
a trusted ingress that strips any client-supplied forwarding headers and sets
its own `X-Forwarded-For`. Blindly trusting that header lets clients rotate the
rate-limit identifier.

The Drupal `stir_account` module remains responsible for its own Flood API
limits. The local protected-page limiter does not replace Drupal auth limits.

## Webform Submission Limits

The webform proxy validates request, file, and field counts before forwarding a
submission to `stir_webform_rest`:

| Variable | Default | Purpose |
| --- | ---: | --- |
| `WEBFORM_MAX_REQUEST_BYTES` | `10485760` | Total request/parsed multipart bytes |
| `WEBFORM_MAX_FILE_BYTES` | `5242880` | Maximum bytes for one file |
| `WEBFORM_MAX_FILES` | `5` | Maximum uploaded files |
| `WEBFORM_MAX_FIELDS` | `100` | Maximum non-file multipart fields |

H3 buffers multipart data before application-level multipart checks. The Nuxt
checks are validation, not a pre-buffer memory cap. Production must reject
request bodies at or below `WEBFORM_MAX_REQUEST_BYTES` at the CDN, load
balancer, or ingress before they reach Nitro, including chunked multipart
requests.

The defaults are global safety ceilings, not replacements for Drupal element
configuration. Before rollout, compare them with the largest deployed Webform,
each upload element's `#max_filesize`/multiple-file behavior, and PHP/edge
limits. Raise the Nuxt values deliberately when a valid form exceeds a default,
then smoke-test that form; otherwise the proxy returns `413` before Drupal.

The proxy requires `webform_id` and `turnstile_response`, fetches a Drupal CSRF
token, and forwards the filtered Drupal session cookie consistently with both
the CSRF request and final submission. Drupal remains the authority that
verifies the Turnstile token and submission access.
