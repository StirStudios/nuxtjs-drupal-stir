# Validation Architecture

This layer uses one Valibot and Nuxt UI Standard Schema foundation with two domain-specific schema flows.

## 1) Dynamic Drupal Webforms

- Entry points:
  - `layers/webform/app/components/global/Paragraph/Webform.vue`
  - `layers/webform/app/utils/buildValidationSchema.ts`
- Purpose:
  - Build Valibot schemas at runtime from Drupal webform metadata and field states.
- Notes:
  - Handles visibility/conditional logic from Drupal definitions.
  - Optimized for reusable content-driven forms where fields vary per webform.
  - Forms remain server-rendered, then hydrate when their paragraph becomes
    visible. Field renderers remain async code-split so only field types used by
    that form are loaded after hydration.
  - Text, textarea and number fields keep what a visitor typed before they
    hydrated (`useEarlyInput`).

## 2) Explicit Auth and Account Forms

- Entry points:
  - `layers/auth/app/utils/authValidation.ts`
  - `layers/auth/app/composables/auth/*`
  - `layers/auth/app/pages/account/settings.vue`
- Purpose:
  - Use explicit, stable Valibot schemas for login, register, password reset, and account password change.
- Notes:
  - Password policy is centralized in `authValidation.ts`.
  - Route-token checks (for reset links) are validated in composables in addition to Valibot field checks.

### Profile fields

`layers/auth/app/utils/profileValidation.ts` validates Drupal-described profile
fields. Required fields treat `null`, blank strings and empty (or all-blank)
arrays as missing. `cardinality` limits the number of non-blank entries (`-1`
is unlimited), and each entry is format-checked: `email` fields, and `link`
fields named or labelled for email (`mailto:` allowed), must be addresses;
other `link` fields must be `http(s)` URLs. Read-only fields are skipped.

## Shared Validation Error Mapping

- Utility: `layers/auth/app/utils/validationErrors.ts`
- Purpose:
  - Normalize Valibot issues into Nuxt UI field errors (`{ name, message }[]`).
  - Reused by auth and account flows to keep error behavior consistent.

## Source of Truth

- Client validation improves UX only.
- Drupal remains the authoritative validator on submit for all forms.
