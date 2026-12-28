# Downstream compliance

Drupal is the single source of truth for legal and accessibility content. Use
standard published Drupal pages so aliases, revisions, Metatag output, JSON:API,
and menu links all follow the normal content workflow. Nuxt must not duplicate
policy content or define competing routes.

The shared package provides a small compliance inventory and audit command. It
does not generate legal claims, replace accessibility testing, or publish
agent-generated edits.

## Adopt it

1. Create or reuse Drupal Basic Pages for Privacy Policy, Terms of Service, and
   Accessibility Statement.
2. Add those Drupal nodes to the footer menu and give them stable URL aliases.
3. Use native Drupal text components; do not embed a policy vendor.
4. Run `pnpm exec stir-compliance-init` in the downstream Nuxt repository. It
   creates generic `compliance/site.json` and `compliance/REVIEW.md` starters
   without overwriting existing files. Replace every `REPLACE_*` value with a
   verified project fact.
5. The initializer adds separate `audit:compliance`, `audit:seo` and
   `audit:perf` scripts plus a combined `audit:site` command without replacing
   customised scripts (an unmodified earlier `audit:site` default is upgraded). Run the
   focused command while iterating, and `audit:site` at launch, on each
   `nextReview` date and after adding a form, vendor, tracker or embed. Keep
   both out of `verify:core`: they check the live site, so they must not gate
   code deploys. CI runs only `stir-compliance-init --check`, which confirms the
   compliance files are present and current.

The audit validates the inventory, review schedule, Drupal page contract,
consent rationale, and common tracker references. SEO audits use `owner.domain`
from `compliance/site.json`, and `pnpm audit:compliance` checks the rendered
legal pages on that domain. Neither reads environment variables, so a local or
staging value can never point an audit at the wrong site. To check another
origin deliberately, pass it on the command line, such as
`pnpm audit:seo --url http://localhost:3000`. Every run prints its `TARGET`.

### Free privacy page sites

A simple site with only a short privacy page, and no paid compliance audit,
sets `level` to `free`. This is its whole `compliance/site.json`:

```json
{ "version": 1, "level": "free", "owner": { "domain": "example.com" } }
```

The audit then checks only that page: it is live at `/privacy-policy`, matches
`compliance/legal/privacy-policy.html` when that file exists, and covers the
services it detects. Every open form must delete old submissions and store no
IP addresses. Terms, an accessibility statement, a review schedule and an
inventory are not required.

It reports an error when the site outgrows the free page: public accounts,
payments, a newsletter or mailing list, Calendly booking, file uploads, Google
Tag Manager or the Meta Pixel. `technology.inactive` still records an installed
but unused service. The audit cannot detect everything that needs the full
audit, such as a site aimed at children. A pass is not a compliance audit.

`prelaunch`, below, works the same way at this level.

### Before a site launches

Until cutover, `owner.domain` still resolves to the outgoing site, so the audit
holds this project to pages it does not serve yet. Set `"prelaunch": true` in
`compliance/site.json` to keep those findings visible without failing the build:

```json
{ "version": 1, "prelaunch": true }
```

While it is set, the audit reports live page problems (missing pages, an Enzuzo
or widget embed, an unreachable origin) as warnings prefixed `(pre-launch)`,
prints a `PRELAUNCH` line naming the target, and never lets the outgoing site's
copy stand in for tracked legal text when checking service disclosures. Tracked
copy, the inventory, the review schedule, and Drupal evidence are still held to
the usual errors. Remove the flag at cutover: leaving it on hides exactly the
failures the audit exists to catch.

The flag describes `owner.domain` only. Auditing an origin the project already
serves, such as `pnpm audit:compliance --url https://stage.example.com`, ignores
the flag and reports live page problems as errors.

```sh
pnpm audit:compliance
pnpm audit:seo
pnpm audit:perf
pnpm audit:site
```

### Approved copy must be published

Legal pages are content, so a deploy never changes them. When a tracked file in
`compliance/legal/` exists, the audit checks that the live page shows its
wording (ignoring spacing, entities and quote styles) and reports the first
sentence it cannot find. Publish with
`drush stir-tools:compliance-content --apply`; the fleet report then lists
every site whose approved wording is not live yet.

### When the live origin must not be fetched

Some projects, such as an app embedded on other sites, must never be fetched
by an audit. Set `audit.url` to the origin the compliance audit checks instead,
usually the local site:

```json
{ "version": 1, "audit": { "url": "https://nuxt.example.ddev.site" } }
```

`--url` still wins when passed. Like `--url`, it ignores `prelaunch`.

## Fleet report

`stir-compliance-fleet` audits every project below the given folders and prints
one report: errors, warnings and next review date per site, sites with errors
first, then each site's findings.

```sh
pnpm audit:compliance:fleet ~/DevOps
```

There is no site list to maintain. A project is included once it has
`compliance/site.json` (run `stir-compliance-init`), and starter templates that
still hold `REPLACE_*` values are listed as skipped. Each site is audited with
this checkout's checks, so update the layer first to hold every site to the
current rules. The report is printed only; nothing is stored. A single site's
result is also available as one JSON line with `pnpm audit:compliance --json`.
The command exits 1 when any site has an error.

## Service discovery

`pnpm audit:compliance` does not trust the inventory alone. It reads the Drupal
config export (`config/sync` or `../config/sync`), `app/app.config.ts`, and
environment variable names (never values) to discover which services a site
actually runs, then applies only the rules that evidence triggers:

| Evidence | Requires |
| --- | --- |
| Webform config | privacy copy on form data and its retention |
| `stir_turnstile`, `stir_bunny`, `stir_instagram`, Plausible app config | the vendor in the inventory and the Privacy Policy |
| Calendly paragraph (`stir_layout_builder_paragraph_calendly` or its paragraph type) | Calendly in the inventory and the Privacy Policy, or `technology.inactive.calendly` with the reason |
| Calculator paragraph (`stir_layout_builder_paragraph_calculator` or its paragraph type) | the calculator's provider in the inventory and the calculator in the Privacy Policy, or `technology.inactive.calculator` with the reason |
| Mail transport module | an email delivery vendor in the inventory |
| Remote video media type | a warning unless privacy copy covers third-party media (the base recipe installs it everywhere) |
| Public user registration | account forms in the inventory; account and deletion copy in the Privacy Policy and Terms |
| Payment module | a payment vendor; billing copy in the Privacy Policy and Terms |
| Payment module plus role expiry, recurring, or subscription evidence | `dataHandling.checkoutConsentRecord`; automatic renewal and cancellation in the Terms |
| Newsletter module (including `stir_sendy`), user newsletter field, or newsletter block | the list provider and newsletter copy |
| Flag, favorites, or account tracker modules | privacy copy on saved items or activity history |
| Enabled privacy notice | matching storage or vendor declarations |

A brochure site therefore never inherits account, billing, or renewal rules, and
a subscription product cannot pass without them. Declared vendors with no
repository evidence produce a warning. Record an installed but unused service
under `technology.inactive` as `{ "<rule id>": "reason" }`.

A form whose Sendy handler has no consent checkbox produces a warning, because
it copies every submitter to a list that the form's own retention never clears.

Some checks read the legal copy itself:

| Legal copy | Result |
| --- | --- |
| Terms limit liability to a money amount | an error, unless `legal.liabilityCap` records who chose the figure and when |
| Terms name no governing law | a warning |
| Privacy Policy does not mention "Do Not Track" signals | a warning |

```json
{ "legal": { "liabilityCap": "Chosen by the client's lawyer, 2026-01-15." } }
```

Disclosures are checked against tracked legal copy (below), or the rendered
page when a document has no tracked file. Pattern checks confirm a topic
is addressed; they cannot confirm the wording is accurate or sufficient.

## Tracked legal copy

Keep approved legal text in the Drupal project at `compliance/legal/<alias>.html`
(for example `privacy-policy.html` for `/privacy-policy`), or point
`documents.<key>.file` at another path relative to the Nuxt project. Apply it
with the Stir Tools Drush command:

```sh
ddev drush stir-tools:compliance-content          # preview
ddev drush stir-tools:compliance-content --apply  # new revisions
```

The command updates only the text of the page's single Text paragraph, or its
body when it has no sections. It never creates pages, rebuilds layout, or
removes sections, and it skips pages whose text already matches. Projects that
deploy approved copy automatically can call the
`stir_tools.compliance_content` service from their own update hook.

Standard cookieless Plausible Analytics alone normally does not require a
cookie-consent prompt. Enable consent UI only when the actual technology and
applicable rules require a choice.

List the smallest representative set of page templates and critical flows in
`accessibility.auditRoutes`. `pnpm test:a11y` reads that inventory automatically
and scans each route across its configured viewport and color-scheme projects.
Use `data-a11y-scan-hover` and `data-a11y-scan-click` only on safe reusable
states that need explicit coverage. Complete the keyboard, zoom/reflow,
reduced-motion, high-contrast, screen-reader, and Drupal-authored-content checks
in `compliance/REVIEW.md`; automation cannot establish full conformance.

Treat brand preservation as part of remediation. Correct contrast at the
narrowest component or interaction state. A shared primary, semantic, or brand
token should change only after every affected use is visually and accessibly
reviewed.

## Six-month review

Use this scheduled task in each downstream repository:

> Audit this repository, its Drupal content, and its production website using
> compliance/site.json as the verified inventory, but do not rely on that
> inventory alone. Query active Drupal content and blocks; inspect enabled
> modules, Webform handlers, exported configuration, Nuxt app configuration,
> and environment integration names; then visit every public route and protected
> entry route to record third-party scripts, frames, requests, cookies, and
> browser storage. Reconcile every difference before approval. Run pnpm
> audit:site, including the compliance, SEO, and accessibility checks. Compare
> observed behavior with the Drupal Privacy Policy, Terms of Service,
> Accessibility Statement, menu links, metadata, and consent configuration.
> Research material legal or platform changes using current authoritative
> sources. Report verified facts, recommended Drupal edits, owner questions,
> and items requiring counsel separately. Draft changes when supported, but do
> not publish or deploy legal changes without human approval.

`compliance/REVIEW.md` includes an owner questionnaire covering facts that code
cannot establish, such as the legal entity, customer locations, mailbox
provider, marketing use, manual accessibility testing, and captions. Ask it at
every review and record the answers in the dated audit report.

An existing consumer gets new checklists on its next install: `nuxt prepare`
adds missing sections to `compliance/REVIEW.md` outside CI and builds, so the
change is committed with the lockfile. `pnpm exec stir-compliance-init` does the
same on demand and also adds missing package scripts. Both preserve project-specific content while installing versioned review
checklist additions. `pnpm audit:compliance` reports an error when that checklist
is outdated.

Also run the review whenever a change adds a form, vendor, tracker, embed,
payment flow, account feature, user content, or browser storage.

The templates are intentionally generic. Business identity, forms, vendors,
retention, consent rationale, review dates, and public URLs always belong to the
downstream project and must never be copied from another client.
