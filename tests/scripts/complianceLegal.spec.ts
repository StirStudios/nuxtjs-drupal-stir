import { describe, expect, it } from 'vitest'
import { legalCopyFindings, unpublishedCopyFindings } from '../../scripts/compliance/legal.mjs'

const privacy = 'We do not respond to "Do Not Track" signals.'
const terms = 'We are not liable for indirect damages. California law governs these terms.'

describe('compliance legal copy findings', () => {
  it('passes copy that covers each topic and sets no money limit', () => {
    expect(legalCopyFindings({ privacy, terms })).toEqual({ errors: [], warnings: [] })
  })

  it.each([
    'Our total liability for a website-related claim will not exceed $100.',
    'Their total liability will not exceed the greater of the amount you paid or US$100.',
    'Liability is limited to one hundred dollars.',
  ])('rejects a liability limit nobody decided: %s', (cap) => {
    const text = { privacy, terms: `${terms} ${cap}` }

    expect(legalCopyFindings(text).errors).toEqual([expect.stringContaining('legal.liabilityCap')])
    expect(legalCopyFindings(text, { liabilityCap: ' ' }).errors).toHaveLength(1)
    expect(legalCopyFindings(text, { liabilityCap: 'Chosen by counsel, 2026-01-15.' }).errors).toEqual([])
  })

  it('does not mistake a price elsewhere in the terms for a liability limit', () => {
    expect(legalCopyFindings({ privacy, terms: `${terms} The deposit is $100.` }).errors).toEqual([])
  })

  it.each([
    'These terms are governed by the laws of the State of California.',
    'These terms are governed by California law.',
    'California law governs these terms.',
  ])('accepts governing law wording: %s', (text) => {
    expect(legalCopyFindings({ terms: text }).warnings).toEqual([])
  })

  it('warns about a missing governing law and Do Not Track explanation', () => {
    expect(legalCopyFindings({ privacy: 'We use cookies.', terms: 'Use the site lawfully.' }).warnings).toEqual([
      expect.stringContaining('which law governs'),
      expect.stringContaining('Do Not Track'),
    ])
  })

  it('reports nothing for documents it could not read', () => {
    expect(legalCopyFindings({})).toEqual({ errors: [], warnings: [] })
  })
})

describe('compliance unpublished copy findings', () => {
  const documents = { privacy: { title: 'Privacy Policy' } }

  it('accepts a live page that shows the approved copy among its other content', () => {
    const tracked = { privacy: 'We don’t sell data. Ask us &amp; we “remove” it.' }
    const rendered = { privacy: 'Menu Privacy Policy We don\'t sell data . Ask us & we "remove" it. Footer' }

    expect(unpublishedCopyFindings(tracked, rendered, documents)).toEqual([])
  })

  it('reports the first approved sentence the live page lacks', () => {
    const tracked = { privacy: 'We keep forms. We keep a backup list.' }
    const rendered = { privacy: 'Privacy Policy We keep forms. Footer' }

    expect(unpublishedCopyFindings(tracked, rendered, documents)).toEqual([
      expect.stringContaining('Privacy Policy on the live site differs from the approved copy, starting at "We keep a backup list."'),
    ])
  })

  it('skips documents without both a tracked file and a live page', () => {
    expect(unpublishedCopyFindings({ privacy: 'Text.' }, { privacy: undefined }, documents)).toEqual([])
    expect(unpublishedCopyFindings({}, { privacy: 'Live.' }, documents)).toEqual([])
  })
})
