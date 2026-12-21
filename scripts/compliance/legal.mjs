// Checks legal copy for positions and topics no service rule covers.

const sentences = text => text.split(/(?<=[.!?])\s+/)

const LIABILITY_CAP = /(?:\$|\b(?:USD|dollars?)\b)/i
const GOVERNING_LAW = /\bgovern(?:ed|ing|s)?\b[^.]{0,80}\blaws?\b|\blaws?\b[^.]{0,80}\bgoverns?\b/i

/**
 * @param {Record<string, string>} legalText Plain legal copy keyed by document.
 * @param {{ liabilityCap?: string }} [decisions] Client decisions recorded in site.json `legal`.
 * @returns {{ errors: string[], warnings: string[] }} Findings.
 */
export function legalCopyFindings(legalText, decisions = {}) {
  const errors = []
  const warnings = []
  const { privacy, terms } = legalText

  if (typeof terms === 'string') {
    const cap = sentences(terms).find(sentence => /\bliab/i.test(sentence) && LIABILITY_CAP.test(sentence))
    if (cap && !decisions?.liabilityCap?.trim?.()) {
      errors.push('The terms document limits liability to a money amount with no recorded decision; remove it, or record who chose the figure and when in legal.liabilityCap.')
    }
    if (!GOVERNING_LAW.test(terms)) {
      warnings.push('The terms document does not say which law governs it; ask the client which state or country applies.')
    }
  }

  if (typeof privacy === 'string' && !/do[- ]not[- ]track/i.test(privacy)) {
    warnings.push('The privacy document does not explain how the site treats "Do Not Track" browser signals.')
  }

  return { errors, warnings }
}

const ENTITIES = { amp: '&', nbsp: ' ', quot: '"', apos: '\'', lt: '<', gt: '>', rsquo: '\'', lsquo: '\'', rdquo: '"', ldquo: '"', ndash: '–', mdash: '—', hellip: '…' }

// Compares wording only: entities, quote styles and spacing differ between the
// tracked file and the page Nuxt renders without the text changing.
function comparable(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (entity, name) => ENTITIES[name.toLowerCase()] ?? entity)
    .replace(/[‘’]/g, '\'')
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?)])/g, '$1')
    .trim()
}

/**
 * Finds approved legal copy that the live page does not show yet.
 *
 * @param {Record<string, string>} tracked Plain tracked copy keyed by document.
 * @param {Record<string, string | undefined>} rendered Plain live page text keyed by document.
 * @param {Record<string, { title?: string }>} [documents] Document settings, for titles.
 * @returns {string[]} One finding per document whose live text differs.
 */
export function unpublishedCopyFindings(tracked, rendered, documents = {}) {
  const findings = []
  for (const [key, text] of Object.entries(tracked)) {
    if (typeof rendered[key] !== 'string' || typeof text !== 'string') continue
    const live = comparable(rendered[key])
    const approved = comparable(text)
    if (live.includes(approved)) continue
    const missing = sentences(approved).find(sentence => !live.includes(sentence)) ?? approved
    const excerpt = missing.length > 90 ? `${missing.slice(0, 90)}…` : missing
    findings.push(`${documents[key]?.title ?? key} on the live site differs from the approved copy, starting at "${excerpt}"; publish it with drush stir-tools:compliance-content --apply.`)
  }
  return findings
}
