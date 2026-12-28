// Checks exported Drupal Webforms against the compliance inventory.
//
// Mirrors how Webform resolves settings at runtime: a form's own falsy value
// falls back to the site-wide `default_*` setting (Webform::getSetting()), so a
// form exported with `form_disable_remote_addr: false` still stores no IP when
// the site-wide default disables it.

const enabled = (source, key) => new RegExp(`^\\s*${key}:\\s*true\\s*$`, 'm').test(source)
const scalar = (source, key) => source.match(new RegExp(`^\\s*${key}:\\s*['"]?([^'"\\s#]+)['"]?\\s*$`, 'm'))?.[1]

// Top-level only: handlers and elements also carry indented `id:` keys.
const formId = source => source.match(/^id:\s*['"]?([^'"\s]+)['"]?\s*$/m)?.[1]

// Purge modes that delete completed submissions; `draft` only removes drafts.
const PURGES_COMPLETED = new Set(['completed', 'all'])

/**
 * Finds forms that save every submitter to a mailing list without asking.
 *
 * @param {Array<{ source: string }>} forms Exported webform.webform.*.yml sources.
 * @returns {string[]} Warnings.
 */
export function mailingListFindings(forms) {
  const warnings = []
  for (const { source } of forms) {
    const id = formId(source)
    // Each handler starts at two spaces; its own keys are indented deeper.
    const handlers = source.match(/^handlers:[ \t]*\n((?:[ \t]+.*(?:\n|$))*)/m)?.[1].split(/^(?= {2}\S)/m) ?? []
    const unasked = handlers.some(handler =>
      scalar(handler, 'id') === 'stir_sendy_subscribe'
      && scalar(handler, 'status') !== 'false'
      && !scalar(handler, 'consent_element'))
    if (id && unasked) {
      warnings.push(`Drupal Webform ${id} saves every submitter to a mailing list with no consent checkbox; disclose the copy and how long it is kept, add consent_element, or remove the handler.`)
    }
  }
  return warnings
}

const storesIp = (source, disabledByDefault) => !disabledByDefault
  && !enabled(source, 'form_confidential')
  && !enabled(source, 'form_disable_remote_addr')

/**
 * Checks the forms of a free-level site, which may only be simple contact forms.
 *
 * @param {{ settingsSource: string | null, forms: Array<{ source: string }> }} input Exported Webform config.
 * @returns {string[]} Blocking findings.
 */
export function freeWebformFindings({ settingsSource, forms }) {
  const errors = []
  const disabledByDefault = settingsSource !== null && enabled(settingsSource, 'default_form_disable_remote_addr')
  for (const { source } of forms) {
    const id = formId(source)
    if (!id || /^status:\s*closed\s*$/m.test(source)) continue

    if (/#type['"]?:\s*['"]?(?:managed_file|webform_\w+_file)\b/.test(source)) {
      errors.push(`Drupal Webform ${id} accepts file uploads; this site has outgrown the free privacy page.`)
    }
    if (/^\s+id:\s*['"]?stir_sendy_subscribe\b/m.test(source)) {
      errors.push(`Drupal Webform ${id} adds people to a mailing list; this site has outgrown the free privacy page.`)
    }
    if (storesIp(source, disabledByDefault)) {
      errors.push(`Drupal Webform ${id} stores the submitter IP; turn on form_disable_remote_addr.`)
    }
    if (!PURGES_COMPLETED.has(scalar(source, 'purge') ?? 'none') || !(Number(scalar(source, 'purge_days')) > 0)) {
      errors.push(`Drupal Webform ${id} never deletes completed submissions; set purge and purge_days.`)
    }
  }
  return errors
}

/**
 * @param {object} input
 * @param {string | null} input.settingsSource webform.settings.yml, or null when unreadable.
 * @param {Array<{ source: string }>} input.forms Exported webform.webform.*.yml sources.
 * @param {{ storeSubmitterIpWithSubmission?: boolean, drupalSubmissionRetention?: number | string }} [input.dataHandling]
 * @param {string[]} [input.formIds] Webform IDs declared in the inventory.
 * @returns {string[]} Blocking findings.
 */
export function webformFindings({ settingsSource, forms, dataHandling = {}, formIds = [] }) {
  const errors = []
  const inventoryDisablesIp = dataHandling.storeSubmitterIpWithSubmission === false
  const disablesIpByDefault = settingsSource !== null && enabled(settingsSource, 'default_form_disable_remote_addr')
  if (settingsSource !== null && disablesIpByDefault !== inventoryDisablesIp) {
    errors.push('Drupal Webform IP default conflicts with dataHandling.storeSubmitterIpWithSubmission.')
  }

  const retention = dataHandling.drupalSubmissionRetention
  const expectedIds = new Set(formIds)
  const exportedIds = new Set()
  for (const { source } of forms) {
    const id = formId(source)
    if (!id) continue
    exportedIds.add(id)

    if (inventoryDisablesIp && storesIp(source, disablesIpByDefault)) {
      errors.push(`Drupal Webform ${id} stores the submitter IP contrary to the inventory.`)
    }

    const purge = scalar(source, 'purge') ?? 'none'
    if (retention === 'indefinite' && purge !== 'none') {
      errors.push(`Drupal Webform ${id} has automatic purge enabled contrary to indefinite retention.`)
    }
    if (Number.isInteger(retention) && retention > 0) {
      const days = Number(scalar(source, 'purge_days'))
      if (!PURGES_COMPLETED.has(purge)) {
        errors.push(`Drupal Webform ${id} never purges completed submissions contrary to drupalSubmissionRetention (${retention} days).`)
      } else if (!(days > 0) || days > retention) {
        errors.push(`Drupal Webform ${id} keeps completed submissions for ${days > 0 ? days : 'an unset number of'} days, longer than drupalSubmissionRetention (${retention} days).`)
      }
    }
  }

  for (const id of expectedIds) {
    if (!exportedIds.has(id)) errors.push(`Declared Drupal Webform ${id} is missing from the config export.`)
  }
  for (const id of exportedIds) {
    if (!expectedIds.has(id)) errors.push(`Drupal Webform ${id} is not declared in technology.formIds.`)
  }

  return errors
}
