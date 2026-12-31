import { describe, expect, it } from 'vitest'
import { richTextHref } from '../../layers/editorial/app/utils/richTextLink'

describe('rich text link addresses', () => {
  it('stores a picked page by the path search returns, not its entity URI', () => {
    expect(richTextHref({ uri: 'entity:node/12', page: { path: '/about' } })).toBe('/about')
    expect(richTextHref({ uri: 'entity:node/12' })).toBeNull()
  })

  it('keeps safe typed addresses and adds https to a bare domain', () => {
    for (const uri of ['https://example.com', '/contact', '#part', 'mailto:a@example.com', 'tel:+15551234']) {
      expect(richTextHref({ uri })).toBe(uri)
    }
    expect(richTextHref({ uri: ' example.com ' })).toBe('https://example.com')
    expect(richTextHref({ uri: '  ' })).toBe('')
  })

  it('refuses script and data addresses', () => {
    for (const uri of ['javascript:alert(1)', 'JavaScript:void(0)', 'data:text/html,x', 'vbscript:x']) {
      expect(richTextHref({ uri })).toBeNull()
    }
  })
})
