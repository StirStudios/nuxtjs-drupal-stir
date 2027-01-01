import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const readPackage = (path: string) =>
  JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')) as {
    dependencies: Record<string, string>
  }

// The accordion is built from Reka UI's parts. Nuxt UI pins an exact Reka UI
// version, so any other version here ships a second copy to every site.
it('uses the Reka UI version Nuxt UI pins', () => {
  expect(readPackage('package.json').dependencies['reka-ui'])
    .toBe(readPackage('node_modules/@nuxt/ui/package.json').dependencies['reka-ui'])
})
