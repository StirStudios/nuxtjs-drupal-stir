import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// A transform on a card makes it the containing block for the fixed edit
// controls inside it, so the edit tab is drawn off the card while hovering.
describe('ContentInteractiveCard', () => {
  it('does not transform the card on hover', () => {
    const source = readFileSync(fileURLToPath(new URL('../../layers/theme/app/components/Content/InteractiveCard.vue', import.meta.url)), 'utf8')

    expect(source).not.toMatch(/(?:translate|scale|rotate)-/)
  })
})
