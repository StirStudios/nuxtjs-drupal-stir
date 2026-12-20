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
