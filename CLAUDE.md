# CLAUDE.md

This repository is a **Nuxt 4 layer/base theme** using **Nuxt UI 4 + Tailwind 4** with
**Lupus Decoupled Drupal (Custom Elements)**, fetched and rendered by the layer itself.
Use these rules for all changes.

## Required skills

- For Nuxt, Vue, Nuxt UI, Nitro, Custom Elements, SSR, hydration, frontend caching, proxy, or cross-stack work, use the `stir:stir-decoupled-frontend` skill.
- For metadata, canonical URLs, robots, sitemaps, redirects, structured data, social previews, or indexing work, also use the `stir:stir-decoupled-seo` skill.
- For components, content, forms, navigation, media, animation, or accessibility audits, also use the `stir:stir-accessibility` skill.

## Project overview

- **Framework:** Nuxt 4 (SSR by default, Nitro runtime)
- **UI:** Nuxt UI 4 + Tailwind CSS 4
- **CMS integration:** Lupus Decoupled Custom Elements through `useStirDrupalCe()` (the layer replaced `nuxtjs-drupal-ce`)
- **Performance modules:** `nuxt-vitalizer`
- **Additional modules:** robots, sitemap, turnstile, scripts, eslint

## Repository structure (high level)

- `nuxt.config.ts` - the full layer: only an `extends` list of `layers/*`
  (platform, seo, listing, editorial, integrations, analytics, webform, auth,
  errors; diagnostics only for `STIR_PERF_ANALYZE` in this workspace).
- `layers/<name>/` - Nuxt layers, each with its own `nuxt.config.ts` and, as
  needed, `app/` (components, composables, pages, plugins, `app.config.ts`,
  `types`), `server/` (Nitro routes, middleware, utils) and `shared/`
  (app/server types and utils). `platform` extends `foundation`, `core`,
  `theme` and `errors`; `theme/app` holds the base UI (`app.config.ts`, `assets/css`,
  global components). See `docs/layers.md`.
- `presets/` - `minimal` and `full` entry points (`exports` in `package.json`).
- `config/` - shared build-time config helpers (runtime, sitemap, component
  overrides).
- `server/` - only the root `tsconfig.json`; server code lives in
  `layers/*/server`.
- `contracts/`, `scripts/`, `tests/` - stir-tools contracts, audit/perf/docs
  scripts, and unit, Nuxt runtime, e2e and consumer-fixture tests.
- `docs/` - integration and project docs.

## Environment and configuration rules

- Keep `.env`-driven config aligned with `nuxt.config.ts`; avoid hardcoded URLs/secrets.
- If adding/renaming env vars, update `readme.md` and mention in your summary.
- When changed, explicitly document purpose and expected values for:
  - `DRUPAL_URL`
  - `DRUPAL_API_KEY`
  - `NUXT_SITE_URL`
  - `NUXT_SITE_NAME`
  - `NUXT_ENV`
  - `NUXT_INDEXABLE`
  - `TURNSTILE_KEY`
  - `TURNSTILE_SECRET`
- Call out runtime overrides via `NUXT_PUBLIC_DRUPAL_CE_*` variables whenever used.
- If route rules/redirects change, document user-facing impact.

## Coding conventions

- Keep one-use implementation types inline, app-only public contracts in the owning layer's `app/types`, and app/server contracts in its `shared/types`.
- Treat `layers/theme/app/assets/css/main.css` as an import/index file; place new styles in focused partials beside it.

## UI architecture and reuse

- Configure shared Nuxt UI behavior in `layers/theme/app/app.config.ts`; downstream projects should inherit these defaults and override only genuine project requirements.

## Drupal CE integration guidance

- Prefer `useStirDrupalCe()` and the layer's Drupal composables before custom fetch logic.
- Preserve internal Nuxt CE proxy behavior (`/api/*`) when changing auth/header middleware.
- API key responsibilities must stay explicit:
  - Nuxt layer: forwards `x-api-key` on internal proxy/server calls to Drupal.
  - Drupal/edge: enforces access policy for CE/data endpoints.
- Do not narrow API-key middleware scope without verifying homepage, CE page fetch, and menu endpoint behavior.
- Keep schema and mapping assumptions explicit with types or concise inline notes.
- Custom elements resolve by Nuxt component name: `useDrupalElements`
  (`resolveCustomElement`) PascalCases the element name and looks up a global
  component, so `paragraph-hero` renders `ParagraphHero`. Paragraph bundles
  live at `layers/*/app/components/global/Paragraph/<Bundle>.vue` in
  PascalCase (`Hero.vue`, `CarouselItem.vue` for `paragraph-carousel-item`);
  Nuxt prefixes the `Paragraph/` directory. Without an exact match it tries
  `<Prefix>Default` while dropping trailing segments (`Paragraph/Default.vue`
  → `ParagraphDefault`, `node--default.vue` → `NodeDefault`).
- Custom-element components must be global (`components/global`) to resolve.
- The layer reads the `explicit` Custom Elements JSON format only.
- If changed, document these module options and expected behavior:
  - `drupalBaseUrl`
  - `serverDrupalBaseUrl`
  - `ceApiEndpoint`
  - menu endpoint overrides
- Any change affecting Drupal-driven layout/block/custom-element rendering must be clearly called out in summaries.
- If a feature requires new Drupal fields, CE config, or JSON:API include changes, document in `docs/` or `readme.md`.

## Auth, protected routes, and Drupal API proxy guidance

- Keep Drupal user authentication separate from simple password-protected page access.
- Drupal auth routes (`/api/auth/login`, `/api/auth/logout`, `/api/auth/session`, password reset, registration) should use shared Nitro server utilities for:
  - Drupal base URL resolution
  - API key forwarding
  - request cookie forwarding
  - `set-cookie` response forwarding
  - upstream error normalization
- Prefer aligning custom auth proxy behavior with the layer's `/api/drupal-ce` proxy/header conventions before adding custom behavior.
- Do not route custom auth endpoints through CE page-fetch helpers unless explicitly supported.
- Protected page access should remain lightweight and local to Nuxt unless Drupal auth is intentionally required.
- Global route middleware should only gate configured protected routes.
- Auth system routes must remain public unless explicitly configured otherwise:
  - `/auth/login`
  - `/auth/logout`
  - `/auth/register`
  - `/auth/password/request`
  - `/auth/password/reset`
  - `/auth/verify`
  - `/auth/protected`
- Do not couple protected route middleware to Drupal user login redirects.
- Use explicit redirect config for Drupal auth login/logout behavior.
- Use `?redirect=/path` for protected page return paths when possible.

## Performance evidence

- For LCP, loading-priority, media, or critical-rendering changes, test a production
  build with `pnpm perf:lighthouse` against a representative Drupal payload.
  Use at least three mobile runs, compare medians before and after, and report
  score, FCP, LCP, TBT, total transfer, media transfer, and video request count.
  Component tests alone are not performance evidence.

## Validation checklist

Gates (`package.json`):

- `pnpm verify:core` - prepare, `audit:inventory:check`, `audit:private-names`,
  `audit:single-versions`, `audit:duplicates` (copied code in `layers` and
  `config`; share it rather than raising the limit), `test:all` (coverage, Nuxt runtime, e2e, a11y),
  `lint`, `typecheck`, `build`.
- `pnpm verify:ci` - `verify:core` plus `test:consumer` (consumer fixture
  typecheck, build and packed install) and `test:presets`.

Validation policy:

- Default for production-impacting and upstream PR changes: reconcile the target branch, regenerate tracked inventories/contracts (`pnpm audit:inventory`, `pnpm contracts:sync`), run the local checks below, and let CI run `pnpm verify:ci` on the PR.
- If debugging failures, run the individual commands:
  - `pnpm lint`
  - `pnpm typecheck`
  - `pnpm test`
  - `pnpm test:nuxt`
  - `pnpm test:e2e`
  - `pnpm test:a11y`
  - `pnpm build`
- `pnpm generate` only when static output behavior is affected; `pnpm dev` for manual checks.
- For docs-only or clearly isolated non-runtime edits, targeted validation is acceptable, but state what was intentionally skipped.
- Any change touching auth, headers, route middleware, CE fetch/proxy behavior, or runtime config must pass the full validation set above, in CI or locally one suite at a time.

Running tests locally without stalling the machine:

- Each Nuxt runtime spec boots a full Nuxt app and each e2e spec runs a full build. Run in parallel next to other work, they have exhausted memory and stalled a developer's Mac.
- For quick checks run `pnpm lint`, `pnpm typecheck` and `pnpm test` (unit only), one after another, not in parallel.
- Run heavy suites (`test:nuxt`, `test:e2e`, `test:all`, `verify:*`, consumer and preset builds) one at a time. Never run them alongside typecheck, a dev server, a client site's build or DDEV work. Prefer leaving `verify:ci` to CI.
- `scripts/test/heavy.mjs` refuses a heavy run when another one holds its lock or the load average is above 1.5x the cores. Don't bypass it with `STIR_HEAVY_OK=1` on a local machine; wait, or report the check as skipped.
- Don't start a heavy run in the background and then start other heavy work.

Security change smoke checklist (required when auth/header/routing behavior changes):

- Homepage load (`/`) succeeds.
- One inner CE route succeeds.
- Menu fetch succeeds.
- Webform submit proxy path behaves as expected.
- Paragraph read/update endpoints behave as expected (if enabled).

If checks are skipped, state exactly which were not run and why.

## Release and safety rules

- **Release to `main` once a week.** Work collects on `dev`; on Tuesday `dev` goes to `main` in `stir-tools` and `nuxtjs-drupal-stir` together. Every move of `main` puts all the sites behind. Only a security fix or something broken on a live site goes out sooner. This does not replace asking before anything goes to `main`.
- Update sites through the Stir Ops app, reference sites first, not by running `fleet-sync.sh` directly: the app also runs the database updates and exports the Drupal config, so removed fields do not come back.
- **This repository is public. Never name a client project** (site, product,
  domain or repository) in code, tests, docs, the changelog, commit messages
  or pull requests. Say "a client site" or "one site", and use `example.com`
  and neutral fixtures. `pnpm audit:private-names` (part of `verify:core`)
  checks tracked files and CI checks each push's commit messages. Client
  specifics such as the consumer audit targets live in the private ops
  repository.

- Do **not** run `pnpm release` unless explicitly requested.
- Do not break public interfaces, config defaults or shared layer contracts without approval.
- Before removing or renaming an exported symbol, run
  `pnpm audit:consumers --verify` with `STIR_CONSUMER_TARGETS` pointing at
  `ops/consumer-targets.json` in the private ops repository and the relevant
  `STIR_CONSUMER_*` paths set. It packs the layer and runs each consumer's
  typecheck and build against it; without `--verify` it only lists the
  consumers. A grep of this repository
  proves only that the layer does not use a symbol; it says nothing about
  downstream projects, which is how a rename-only cleanup has already broken a
  consumer's typecheck.
- Record consumer-affecting changes in `CHANGELOG.md`: removed or renamed
  exports, changed public composable or component contracts, new or altered
  server routes, behavioural changes, and new required environment variables.
  Downstream projects track this repository as a git branch, so a GitHub
  release is not a signal they receive.

## PR / handoff expectations

- Summaries must include:
  - user-facing changes
  - Drupal integration impact (if any)
  - config/env changes
  - verification performed (or skipped with reason)

## Working notes

- The shared skills come from the `stir` Claude Code plugin (StirStudios/stir-claude), enabled in `.claude/settings.json`; change them there. `.claude/skills` holds only the layer's own `code-audit` skill.
- The Nuxt UI MCP server is configured in `.mcp.json` as `nuxt-ui`. Use it first for Nuxt UI component APIs, props, slots, and theming.
- Commit and push changes to the current branch by default once they're complete. Hold off and let the user review first only when actively debugging/fixing something they want to inspect, or during POC/exploratory work — ask before committing in those cases. Still never open PRs, force-push, or push to `main` without being asked.
