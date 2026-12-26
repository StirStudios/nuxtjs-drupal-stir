# Nuxt 4 + Drupal 11 Decoupled CMS Layer

[![CI](https://github.com/StirStudios/nuxtjs-drupal-stir/actions/workflows/ci.yml/badge.svg)](https://github.com/StirStudios/nuxtjs-drupal-stir/actions/workflows/ci.yml)
![Nuxt](https://img.shields.io/badge/Nuxt-4.x-00DC82?logo=nuxt.js&logoColor=white)
![Nuxt UI](https://img.shields.io/badge/Nuxt%20UI-4.x-00DC82?logo=nuxt.js&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4.x-38BDF8?logo=tailwindcss&logoColor=white)

Stir's shared frontend for Drupal-managed websites. Editors own content and page settings in Drupal; Nuxt renders them with server-side rendering, Nuxt UI and Tailwind. Optional capabilities add inline editing, accounts, Webforms and integrations.

**See the result:** [StirStudios](https://www.stirstudiosdesign.com/) is an example of a project built with this stack, with its own design and content. This repository is the reusable layer, not a copy of that website.

**Start here:** [run the self-contained example](#try-without-a-private-backend), [understand backend requirements](docs/backend-requirements.md), then [configure a consumer](docs/consumer-quickstart.md).

### License

Copyright (C) 2026 StirStudios. This project is free software: you may redistribute it and/or modify it under the GNU General Public License as published by the Free Software Foundation, either version 2 of the License, or (at your option) any later version (`GPL-2.0-or-later`). See [LICENSE](LICENSE) for the full terms. It is provided without warranty, including any implied warranty of merchantability or fitness for a particular purpose.

Commercial use is permitted. When distributing covered code, preserve the license and notices and meet the GPL's corresponding-source requirements. Third-party dependencies retain their own licenses.

**Stir Tools remains a separate, private backend.** This license covers this repository, including its bundled contract snapshots; it does not grant access to or publish the Stir Tools implementation. Its own declared license is `GPL-2.0-or-later`. Calling a Drupal API is not itself the reason this frontend uses GPL; this is StirStudios' licensing choice for the layer.

### Backend requirements at a glance

Ordinary Drupal/Lupus provides the foundation for Custom Elements delivery. **The complete Stir experience also requires Stir Tools endpoints and payload contracts.** Choosing the minimal preset removes optional frontend capabilities; it does not turn this into a drop-in frontend for every ordinary Drupal installation.

Without the private backend, you can inspect the code and run the self-contained fixture tests below. You cannot reproduce live Drupal editing, Stir account workflows or Stir Webform submissions just by cloning this repository. The [backend requirements](docs/backend-requirements.md) explain the capability boundary and what a compatible backend must provide.

## 🚀 Features

- ✅ **Nuxt 4** with full SSR and Vite support
- 🎨 **Nuxt UI 4** with customized design tokens, material-style form variants, and Tailwind 4
- 🧩 **Drupal CE** integration for decoupled content, slot-based layouts, paragraph mapping, and dynamic form rendering
- 🖼️ Rich media support with overlays, modal/gallery display, and content-driven image handling
- 🧱 Flexible content patterns including layout sections, carousels, tabs, timelines, Drupal views, and reusable paragraph mappings
- 📝 Full Drupal webform rendering flow with schema-based validation and SSR-safe behavior
- 📊 Built-in integrations for Turnstile CAPTCHA, Plausible analytics, Sitemap, and Robots
- ♿ Accessibility-focused defaults (form labeling, semantics, keyboard-aware UI, contrast-friendly text tokens)
- ✏️ In-context Drupal editing for content, media, and presentation settings
- 🌀 Smooth scrolling and page transitions
- ⚙️ Vitalizer: LCP-focused prefetch and stylesheet optimization
- 🔐 Unified Drupal auth UI/routes (`/auth/*`) and optional password-protected route gate
- 🧪 ESLint, TypeScript checks, Vitest, and Release It pre-configured
- 📁 Precompressed public assets via Nitro

## 👥 Who This Is For

- Teams building decoupled Drupal + Nuxt websites
- Agencies shipping reusable Nuxt layers across multiple client projects
- Projects that need SSR, sitemap/robots support, webforms, and strong accessibility defaults

## ⚡ Quick Start

### Try without a private backend

Clone this repository and use Node `^22.22.3`, `^24.15.0` or `>=26.0.0`, with `pnpm@10.33.1` as declared in `package.json`.

```bash
git clone https://github.com/StirStudios/nuxtjs-drupal-stir.git
cd nuxtjs-drupal-stir
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
STIR_E2E_BROWSER=true pnpm test:e2e
```

This builds the layer against a temporary local Drupal fixture and opens a headless browser. It checks a page containing “Fixture page”, content fields, public configuration and hydration, then closes the servers/browser. Expect six passing tests. It needs no private Stir Tools checkout, CMS credentials or live Drupal server. It is an executable integration example, not a visual demo server or a production backend.

The fixture lives in [the E2E smoke test](tests/nuxt/e2e/health.e2e.spec.ts). To explore the implementation after this succeeds, use the [consumer quickstart](docs/consumer-quickstart.md).

### Connect a real backend

First obtain a compatible Drupal/Lupus installation and the Stir Tools capabilities your site uses, or implement the documented contracts independently. Configure `.env` using the [environment reference](#-environment-variables), including a real presentation manifest. Then run `pnpm dev`. A production consumer needs its own Drupal content, settings and credentials; the test manifest is not production configuration.

### Downstream projects

Install the layer once under its package name, then extend that installed
package. Keep the Git branch, tag, or commit in `package.json`; do not repeat a
GitHub source in `nuxt.config.ts`.

```json
{
  "dependencies": {
    "@stir/base": "github:StirStudios/nuxtjs-drupal-stir#5.0.0",
    "nuxt": "^4.6.0"
  }
}
```

```ts
export default defineNuxtConfig({
  extends: ['@stir/base'],
})
```

When an application owns `app/assets/css/main.css`, that file intentionally
replaces the layer CSS entry. Import the stable package export; it already
includes the shared Tailwind, Nuxt UI, base, utility, and CMS presentation
sources:

```css
@import '@stir/base/layers/theme/app/assets/css/main';
```

Add project-owned stylesheet imports only when that downstream application
actually has additional styles.

Tailwind CSS 4 does not support responsive variants inside `@apply`. Put the
responsive declaration in its media query instead of using, for example,
`@apply text-3xl sm:text-5xl`.

Pin production projects to a reviewed tag or commit. A branch reference is
appropriate while testing an upcoming change, but it should not be the
production lock.
This layer declares Nuxt as a dependency. Applications should also declare their
Nuxt runtime explicitly and use a compatible version so their own development
and build commands resolve predictably.
The package uses Nuxt's `dev:prepare` convention and does not run a lifecycle
build when installed as a dependency. pnpm 11 and later applications must still keep
their own `onlyBuiltDependencies` policy in `pnpm-workspace.yaml` for native
dependencies such as `esbuild`, `@parcel/watcher`, and `unrs-resolver`; package
manager security policy belongs to the consuming application and is not
inherited from a layer.
Extending `github:StirStudios/nuxtjs-drupal-stir#...` directly while also
installing `@stir/base` is unsupported because Nuxt and the package manager can
resolve different revisions of the same layer.

### Drupal front-page aliases

Drupal remains the source of truth for the configured front page. When a page
payload is marked `is_front_page: true`, requests to that page's Drupal alias
receive a permanent redirect to the active locale's root (or `/` when
localization is not installed). This keeps one indexable homepage without
assuming that the Drupal alias is `/home`. The redirect preserves query
parameters so campaign attribution and query-driven state are not lost.

## 🧱 Tech Stack

<!-- tech-stack:start -->
- **[Nuxt 4](https://nuxt.com/)**: `^4.7.1`
- **[Nuxt UI 4](https://ui.nuxt.com/)**: `^4.13.3`
- **[Tailwind CSS 4](https://tailwindcss.com/)**: `^4.3.5`
- **[Vite](https://vitejs.dev/)** + **[Nitro](https://nitro.unjs.io/)**: provided by Nuxt build/runtime for asset optimization
<!-- tech-stack:end -->

## ✅ Quality Baseline

- Linting: `pnpm lint` (ESLint)
- Type safety: `pnpm typecheck` (Nuxt + Vue TS)
- Unit testing: `pnpm test` (Vitest)
- Nuxt runtime testing: `pnpm test:nuxt` (Nuxt test-utils + Vitest)
- E2E smoke testing: `pnpm test:e2e` (built Nuxt health/runtime smoke)
- Consumer compatibility: `pnpm test:consumer` (fixture typecheck/build plus packed root, minimal, and full profiles)
- Real consumer pilots: `STIR_CONSUMER_TARGETS=/path/to/consumer-targets.json STIR_CONSUMER_EXAMPLE=/path/to/site-nuxt pnpm audit:consumers example --verify`; the target list names client sites, so it lives in the private ops repository (archives committed source into a disposable directory, installs the packed layer and its Nuxt version, then typechecks/builds without changing the project checkout)
- Accessibility auditing: `pnpm test:a11y` (Playwright + axe across responsive and color-scheme states)
- SEO auditing: `pnpm audit:seo` (rendered sitemap, routes, links, images, metadata, headings, robots, and JSON-LD)
- Performance auditing: `pnpm audit:perf` (Lighthouse mobile and desktop on representative routes, against budgets, plus an image resolution scan that scrolls each route at desktop 1920 @1x, 1400, 1280, 1024 and 768 @2x, and mobile 390 @2x and fails when an image is delivered smaller than shown although a larger size was available, or over 1.5x larger than needed although a much smaller size was available; `--no-images` skips it)
- CI/local gate: `pnpm verify:ci` (all tests, lint, typecheck, root build, and consumer checks)

### Running tests without stalling the machine

Each Nuxt runtime spec boots a full Nuxt app and each E2E spec runs a full build, so these suites can exhaust a laptop's memory.

- For quick checks, run `pnpm test` (unit only), plus `pnpm lint` and `pnpm typecheck`.
- Run heavy suites (`test:nuxt`, `test:e2e`, `test:all`, consumer and preset builds) one at a time. Never run them alongside `typecheck`, a dev server or DDEV work. Leave `test:all` and `verify:ci` to CI.
- Heavy scripts run through `scripts/test/heavy.mjs`. It refuses to start while another heavy run from this checkout holds the lock, or while the load average is above 1.5× the core count. Set `STIR_HEAVY_OK=1` to override; CI skips it.
- The Nuxt runtime suite uses a quarter of the cores (`STIR_TEST_MAX_WORKERS` raises it), and E2E builds run one file at a time unless `CI` is set.
- Bundle/perf visibility: `pnpm perf:report`; after an analyzed build use `pnpm perf:report --no-build --warn-budget` to reuse it. CI blocks initial editor leakage and reports historical size overruns without hiding them by raising the limits.
- Coverage: explicit config/server/shared/utility TypeScript (including unimported files); Vue/composable behavior has a separate Nuxt runtime suite. The percentage is not whole-layer coverage.
- TypeScript: generated Nuxt app/server/shared/node project references; aliases are configured once in the layer, not duplicated in root TypeScript paths.

### Compliance and SEO audits in downstream projects

Run `pnpm exec stir-compliance-init` after installing this layer. After an
update, `nuxt prepare` (the `postinstall` step) adds any new review checklists
to an existing `compliance/REVIEW.md` itself (never in CI or a build); commit
the file with the lockfile.
It preserves the downstream inventory and review notes while adding any missing
review sections and package scripts. The generated commands remain independent:

- `pnpm audit:compliance` validates the project inventory, Drupal form settings,
  legal-page contract, consent rationale, and review schedule.
- `pnpm audit:seo` crawls the public sitemap using `owner.domain` from the inventory
  and representative routes for broken links or images and rendered SEO defects.
- `pnpm audit:perf` runs Lighthouse (performance only) for mobile and desktop on
  `performance.auditRoutes` against `owner.domain` or `--url`, reporting score,
  LCP and its element, FCP, TBT, CLS, page weight and the top opportunities,
  and fails or warns against budgets (`performance.budgets` overrides them per
  site). It uses the Playwright Chromium from `pnpm test:a11y:install` (or
  `CHROME_PATH`) with real devtools throttling; `--throttling=simulate` matches
  PageSpeed Insights, and `PAGESPEED_API_KEY` runs through that API instead.
  Local runs need `pnpm add -D lighthouse chrome-launcher`. Narrow a run with
  `PERF_ROUTES=/,/gallery`, `--form-factor=mobile`, or save each report with
  `--output=<dir>`.
- `pnpm audit:site` runs compliance, SEO, performance
  and accessibility together for a periodic or release review.

### Menu check, signed in and signed out

A signed-in visitor's browser loads the menus itself, so a site can look right
to visitors and have no menu for editors and members. After a deploy, run this
from the layer checkout (a site with `@playwright/test` has it as
`pnpm exec stir-menus`):

```bash
pnpm audit:menus https://www.example.com /about --member=/dashboard
```

It opens each path (`/` by default) both ways and fails when the signed-in
browser lacks a menu link or an API address answers 404 or 5xx. `--member`
opens a members-only page with a made-up session that exists only in the check's
own browser. It needs no account and sends only page loads, so it is safe on a
live site. `pnpm test:consumer:packed` runs the same check on a packed site.

### Accessibility audits in downstream projects

The package exposes the reusable `stir-a11y` command. Add these scripts to a
downstream project's `package.json` (package scripts are not inherited through
Nuxt layers):

```bash
pnpm add -D @axe-core/playwright@^4.12.1 @playwright/test@^1.61.1
```

```json
{
  "scripts": {
    "test:a11y": "stir-a11y",
    "test:a11y:install": "stir-a11y install chromium",
    "test:a11y:report": "stir-a11y show-report playwright-report"
  }
}
```

Run `pnpm test:a11y:install` once, then `pnpm test:a11y`. The portable default
starts the downstream's Nuxt dev server and scans `/` in desktop/mobile and
light/dark modes. Configure a deployed target and representative routes with:

```bash
A11Y_BASE_URL=https://www.example.com \
  A11Y_ROUTES=/,/about,/contact pnpm test:a11y
```

Supported audit configuration:

- `A11Y_BASE_URL`: scan an existing site and skip the managed local server.
- `A11Y_ROUTES`: comma-separated route list. When omitted, the runner reads
  `accessibility.auditRoutes` from `compliance/site.json`, then falls back to `/`.
- `A11Y_ROOT_SELECTOR`: Nuxt application root selector; defaults to `#__nuxt`. Set this when an embeddable application configures a custom `app.rootId`.
- `A11Y_DOCUMENT_MODE`: set to `widget` for an embedded application whose host document owns the page-level `<h1>`; all component and landmark checks remain enabled.
- `A11Y_SERVER_URL`: managed local server URL; defaults to `http://127.0.0.1:4173`.
- `A11Y_SERVER_COMMAND`: managed server command; defaults to `pnpm dev --host 127.0.0.1 --port 4173`.
- `A11Y_USE_FIXTURE`: set to `true` only when the packaged deterministic Drupal fixture should replace the downstream backend; enabled automatically when auditing this base repository.
- `A11Y_HOVER_SELECTOR`: controls whose completed hover states are scanned; defaults to `[data-a11y-scan-hover]`.
- `A11Y_CLICK_SELECTOR`: opt-in controls whose opened state is scanned after
  activation; defaults to `[data-a11y-scan-click]`. Use it for safe, reversible
  menus, dialogs, popovers, and accordions—not submissions or navigation.
- `A11Y_OPAQUE_SELECTOR`: controls that must expose an opaque resting background; defaults to `[data-a11y-scan-opaque]`.
- `A11Y_STATE_SETTLE_MS`: interaction settling time; defaults to `350`.
- `A11Y_MOTION_SETTLE_MS`: entrance-animation settling time before baseline and interaction scans; defaults to `1200`.

The audit scrolls through lazy/viewport content and checks WCAG 2 A/AA,
WCAG 2.1/2.2 AA, and axe best practices. Failures include affected selectors,
current contrast values, and nearest passing foreground/background suggestions.
Full axe JSON, screenshots, traces, and an HTML report are written to the
downstream project. Opt into animation-state coverage with the generic data
attributes above; the harness does not depend on project-specific components.

## 📦 Project Structure

- `nuxt.config.ts` — Root orchestration for layers, modules, runtime config, routing, and build
- `layers/foundation` — Shared Nuxt UI, validation, Drupal request security, session privacy, and baseline CSS
- `layers/platform` — Drupal CE website renderer composed from foundation, core, and theme
- `layers/core` — Server/runtime Drupal integration and backend proxy endpoints
- `layers/theme` — UI components, layouts, composables, utilities, app config, and CSS
- `layers/seo` — Optional sitemap and Drupal-owned global metadata
- `layers/listing` — Optional provider-neutral configured listings
- `layers/auth` — Optional Drupal auth/account UI, middleware, and proxy endpoints
- `layers/webform` — Optional Drupal Webform rendering and submission
- `server/utils` — Shared Nitro utilities reused by multiple layers

## 🔐 Environment Variables

- `DRUPAL_URL`: Base Drupal URL (for CE and API calls), e.g. `https://cms.example.com`
- `DRUPAL_API_KEY`: API key for secured server-side Drupal requests; required by standard Stir downstream deployments
- `DRUPAL_SESSION_COOKIE_NAMES`: Optional comma-separated allowlist for deployments that override Drupal's standard session cookie name
- `DRUPAL_FORWARD_CLIENT_IP`: Forwards one normalized visitor IP on auth/account proxy calls. On by default; set to `'false'` to turn it off
- `DRUPAL_TRUST_PROXY`: Reads the visitor address from the proxy in front of Nuxt: `X-Real-IP`, or else the last `X-Forwarded-For` entry (never the visitor-controlled first one), sent to Drupal in both `X-Real-IP` and `X-Forwarded-For`. On by default; set to `'false'` when nothing in front of Nuxt overwrites those headers (Nuxt reached directly, or hosting whose proxy passes them through), or a visitor can choose the address Drupal sees. With it off, the socket address is forwarded. For Drupal to use the address, Drupal's nginx must trust the Nuxt server as a real-IP proxy
- `PROTECTED_PASSWORD`: Server-only password used by the lightweight `/auth/protected` gate; requires the Turnstile keys below
- `PROTECTED_RATE_LIMIT_ENABLED`: Set to `'false'` to disable the protected-login limiter (default: enabled)
- `PROTECTED_RATE_LIMIT_MAX_ATTEMPTS`: Failed attempts allowed per window (default: `5`)
- `PROTECTED_RATE_LIMIT_WINDOW_SECONDS`: Protected-login window in seconds (default: `900`)
- `PROTECTED_RATE_LIMIT_TRUST_PROXY`: Set to `'true'` only behind a trusted ingress. The visitor address is read from `X-Real-IP`, or else the last `X-Forwarded-For` entry, which the ingress wrote or appended; the visitor-controlled first entry is never used (default: `false`)
- `NUXT_STIR_AUTH_REGISTER_ALLOWED_FIELDS`: Optional JSON array of keys accepted in the registration `fields` payload, for example `'["first_name","newsletter"]'` (default: any well-formed key except base user entity keys)
- `DRUPAL_REQUEST_TIMEOUT_MS`: Timeout for custom Nitro-to-Drupal requests in milliseconds (default: `10000`)
- `WEBFORM_MAX_REQUEST_BYTES`: Maximum webform request size (default: `10485760`, 10 MB)
- `WEBFORM_MAX_FILE_BYTES`: Maximum size of one webform upload (default: `5242880`, 5 MB)
- `WEBFORM_MAX_FILES`: Maximum files per webform submission (default: `5`)
- `WEBFORM_MAX_FIELDS`: Maximum non-file multipart fields per submission (default: `100`)
- `NUXT_SITE_URL`: Public site URL used by SEO modules, e.g. `https://www.example.com`
- `NUXT_SITE_NAME`: Site name used in SEO/meta defaults
- `NUXT_ENV`: Environment label (for example `development`, `staging`, `production`); only a `production` build that includes the SEO capability can be indexable. Any other value shows a red "<Environment> site" badge beside Drupal CMS in the editorial tabs, so editors never mistake a local or development site for the live one; visitors, including clients reviewing a development site, never see it; unset means `development`
- `STIR_BUILD_ID` (optional, build time): names the folder a production build's assets are served from, `/_nuxt/<id>/` (letters, digits, `_` and `-`). Without it the layer uses the first 12 characters of the commit in Capistrano's `REVISION` file, and without that, `/_nuxt/`. It must be the same on every machine that builds a release; never use a random value
- `NUXT_INDEXABLE`: Set to `'false'` to temporarily hide a website (a composition with the SEO capability) even when `NUXT_ENV=production`. Applications without the SEO capability are never indexable and do not need it
- `NUXT_TRAILING_SLASH_REDIRECT`: Set to `'false'` to stop the 301 from a trailing-slash path to the same path without it (same as `runtimeConfig: { trailingSlashRedirect: false }`). On by default.
- `NUXT_LLMS_TXT`: Set to `'false'` to turn off the generated `/llms.txt` at runtime (same as `runtimeConfig: { llmsTxt: false }`). It is already off whenever the site is not indexable
- `DRUPAL_CDN`: Optional public file host, when it differs from `NUXT_IMAGE_CDN`. Its host is trusted as an IPX source alongside `DRUPAL_URL` and `NUXT_IMAGE_CDN`
- `NUXT_PUBLIC_CALCULATOR_LOADER_URL`: Staging and local only. Points the calculator paragraph's widget at a non-production loader; production uses the address in the site's `nuxt.config.ts`, and a production build fails if this is set
- `NUXT_IMAGE_CDN`: Optional absolute CDN origin for Nuxt/IPX derivatives, e.g. `https://images.example.com`; its pull origin must be the Nuxt application and Bunny Optimizer is not required. Its host is also trusted as an IPX source, so the Drupal file URLs `stir_cdn` writes to the same zone are resized
- `NUXT_PUBLIC_PLAUSIBLE_DOMAIN`: Public Plausible site domain override, e.g. `example.com`
- `NUXT_PUBLIC_PLAUSIBLE_API_HOST`: Public Plausible API host override, e.g. `https://analytics.example.com`
- `NUXT_PUBLIC_ERRORS_DSN`: The site's GlitchTip address, e.g. `https://<key>@errors.example.com/<project id>`. Empty (the default) turns error reporting off. The key is public by design. Browser reports also need consent for non-essential scripts. Optional `NUXT_PUBLIC_ERRORS_ENVIRONMENT` (defaults to `NUXT_ENV`) and `NUXT_PUBLIC_ERRORS_RELEASE` (the deployed revision)
- `TURNSTILE_KEY`: Cloudflare Turnstile site key (public widget key)
- `TURNSTILE_SECRET`: Cloudflare Turnstile secret key (server-side verification)

Notes:

- `DRUPAL_API_KEY` is injected automatically only for the internal Drupal CE and menu proxies. Custom server endpoints add it explicitly when calling Drupal; unrelated `/api/*` routes never receive it.
- Most names above are build-time inputs: a deployed app sees a change only after a rebuild, unless it uses the matching `NUXT_*` runtime name. See [Runtime environment](docs/runtime-environment.md) for which settings change on restart and how Stir servers pass `.env` to the app.
- Deployed runtime overrides for the Drupal CE settings include `NUXT_PUBLIC_DRUPAL_CE_DRUPAL_BASE_URL`, `NUXT_PUBLIC_DRUPAL_CE_SERVER_DRUPAL_BASE_URL`, `NUXT_PUBLIC_DRUPAL_CE_MENU_BASE_URL`, and `NUXT_PUBLIC_DRUPAL_CE_CE_API_ENDPOINT`.
- Turnstile verification for webform submissions is enforced in Drupal (`stir_webform_rest`); this layer requires token presence before forwarding.
- The local `/auth/protected` password gate verifies Turnstile server-side before checking the configured password. Its limiter atomically reserves attempts within one Nitro process. Multi-instance deployments must provide the shared atomic adapter described in [the auth guide](docs/auth-integration.md#local-protected-page-rate-limiting), or enforce an equivalent shared edge limit using a trusted client-IP boundary.
- Protected-access cookies are signed with `PROTECTED_PASSWORD`; rotating the password immediately invalidates every existing protected session.
- Nuxt bounds streamed JSON and multipart request bodies before parsing and returns `413` when the wire-body limit is exceeded. Configure the hosting/ingress upload cap at or below `WEBFORM_MAX_REQUEST_BYTES` too: an adapter or upstream proxy may buffer a request before Nitro receives it.
- Align `WEBFORM_MAX_*` with the largest deployed Drupal Webform and its PHP/Webform upload limits before rollout; submissions over the Nuxt limits return `413`.
- When Drupal Flood limits must see the original visitor IP, enable the two `DRUPAL_*CLIENT_IP/TRUST_PROXY` controls only after the ingress replaces forwarded headers and Symfony trusts the Nuxt proxy address.
- `site.indexable` requires the SEO capability, `NUXT_ENV=production` and `NUXT_INDEXABLE !== 'false'`. Plausible runtime enablement requires `NUXT_ENV=production` and `NUXT_INDEXABLE !== 'false'`. Both are read at build time, so build each environment with its own values.
- Every composition (root, presets, and individual capability layers) registers `@nuxtjs/robots` through the foundation layer. A composition without the SEO capability, including `presets/minimal`, is in application mode and never indexable. When `site.indexable` is false, responses carry `X-Robots-Tag: noindex, nofollow`, `/robots.txt` disallows every crawler, and documents, including `ssr: false` ones, get a noindex robots meta tag.
- When the SEO capability is selected, sitemap routes remain registered in non-indexable environments so `/sitemap.xml` can be checked during development and staging; non-indexing is controlled separately through `site.indexable`/robots behavior. Without the SEO capability, `/sitemap.xml`, `/sitemap_index.xml` and `/__sitemap__/**` return a plain 404.
- Auth/session source of truth is server endpoint `/api/auth/session`.
- Cookie-authenticated account changes and paragraph updates require same-origin browser evidence based on `NUXT_SITE_URL`.

## Auth + Account Integration (stir_account)

Auth/account and password-protected page features live in `layers/auth`. The
published root and full preset include it for compatibility. Capability-focused
applications may consume the auth layer directly; it brings the shared
platform and mandatory Turnstile capability with it.

In this repository, auth is enabled by default through:

```ts
// nuxt.config.ts
extends: ['@stir/base/layers/auth/nuxt.config']
```

Use `@stir/base/presets/minimal` for the shared renderer without optional auth,
Webform, SEO, editorial, analytics, scripts, or integration capabilities. Core
Webform submission and Drupal CSRF forwarding remain independent of account
auth.
Drupal's Stir Account settings decide whether frontend account pages are
available. Password-protected Nuxt pages remain independent.

When enabled, the auth layer is aligned with `stir_account` endpoints and uses `/auth/*` pages:

- `/auth/login`
- `/auth/logout`
- `/auth/register`
- `/auth/password/request`
- `/auth/password/reset`
- `/auth/verify`
- `/auth/protected` (optional password-only page gate)

Behavior notes:

- Drupal `/api/auth/config` is the source of truth for account availability, redirects, UI copy, and password policy; frontend values are safe fallbacks only.
- Client auth state comes from `/api/auth/session` only.
- Page requests with a Drupal `SESS*`/`SSESS*` cookie return `Cache-Control: private, no-store, max-age=0`, and skip SSR unless Drupal says the visitor is signed out; anonymous requests keep normal SSR for SEO.
- Register page visibility follows backend policy (`/api/auth/register-policy`), so Drupal account settings remain the source of truth.
- Password reset and verification links are backend-signed and validated before submit.
- Turnstile tokens are required in auth form submissions when enabled by backend policy.

See [Auth Integration Guide](./docs/auth-integration.md) for endpoint contracts, deployment notes, and rate-limit recommendations.
See [Validation Architecture](./docs/validation.md) for Valibot validation flow across webforms and auth/account forms.
See [Drupal Downstream Contracts](./docs/drupal-downstream-contracts.md) for app-context, Drupal view, media, and theme override expectations.

## 🎨 Styling Conventions

- Prefer nested CSS for readability.
- In scoped styles, use `:global(...)` + `:deep(...)` when targeting global theme/state classes.
- Prefer stable class hooks over ARIA/attribute selectors for reusable styling targets.
- Keep `app/assets/css/custom.css` as an import/index file and place new rules in focused partials under `app/assets/css/custom/`.
- If a custom stylesheet grows past roughly 80-120 lines or mixes concerns, split it during the same change.

## 🛠️ Scripts

```bash
pnpm dev        # Start local dev server
pnpm build      # Build for production
pnpm preview    # Preview production build
pnpm lint       # Lint project
pnpm typecheck  # Nuxt + Vue TypeScript checks
pnpm test       # Run unit tests
pnpm test:nuxt  # Run Nuxt runtime tests
pnpm test:e2e   # Run built Nuxt E2E smoke tests
pnpm test:consumer # Verify fixture and packed root/minimal/full consumers
pnpm test:all   # Run unit, Nuxt runtime, E2E, and accessibility tests
pnpm test:watch # Run unit tests in watch mode
pnpm verify:core # Tests, lint, typecheck, and root production build
pnpm verify:ci  # Full gate, including downstream consumer compatibility
pnpm perf:presentation     # Measure the presentation CSS output
pnpm perf:report # Build + output top client chunk size report
pnpm deps:update:safe # Safe dependency update flow
pnpm release    # Verify, version, tag, and create the GitHub release
```

## ✅ Pre-Merge Checks

```bash
pnpm verify:ci
```

This includes unit, Nuxt runtime, E2E, lint, typecheck, root build, and
downstream consumer checks.

Run `pnpm setup:hooks` once per clone to point git at `.githooks/`. The pre-commit hook blocks a commit
while `docs/current-inventory.json` is stale (the first check in
`verify:core`), regenerates it, and asks you to stage it and commit again.

## Dependency Update Policy

Use `pnpm deps:update:safe` for routine updates.
See `docs/dependency-update-policy.md` for the full policy.

## Plausible Analytics

- Plausible tracking now uses `@nuxtjs/plausible`.
- Consent-deferred initialization uses the direct `@plausible-analytics/tracker` runtime.
- Layer-level `analytics.plausible` only overrides `enabled` and `domain`; runtime defaults live in `nuxt.config.ts`.
- `analytics.plausible.scriptUrl` and `analytics.plausible.scriptId` are removed.
- Use `NUXT_PUBLIC_PLAUSIBLE_API_HOST` (or `proxy: true`) with `domain` for endpoint/domain control.
- When `privacyNotice.mode` is `consent`, Plausible does not initialize until the visitor accepts.

See [Runtime Security and Proxy Configuration](./docs/runtime-security.md) for
request limits, proxy trust, cookie forwarding, and Drupal server-origin details.

## Release Checklist

Use `docs/release-checklist.md` as the standard pre-merge/pre-release checklist.
