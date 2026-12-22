import { globSync, readFileSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { compileScript, parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'
import { readContractJson } from './contractFiles'

/**
 * Drupal lists every paragraph type with the props and slots it sends. Each
 * needs a component here that accepts them, or content silently disappears.
 */
interface ParagraphNames {
  element: string
  props: Record<string, string>
  slots: Record<string, string>
}

const root = process.cwd()
const { paragraphs } = readContractJson<{ paragraphs: Record<string, ParagraphNames> }>(
  'fixtures/paragraph-components.json',
)

/** Files that read a paragraph's data in place of its own component. */
const readElsewhere: Record<string, string[]> = {
  // The accordion renders its items itself.
  accordion_item: ['layers/theme/app/components/global/Paragraph/Accordion.vue'],
  // The popup host reads when to open; the component only shows the content.
  popup: ['layers/integrations/app/composables/usePopupData.ts'],
}

/** Sent by Drupal and deliberately not used. */
const ignored: Record<string, string[]> = {
  // Every popup stays dismissed (popup.dismissalTtlDays), whatever this says.
  popup: ['popupOnce'],
}

const components = new Map(
  globSync('layers/*/app/components/global/Paragraph/*.vue', { cwd: root })
    .map(file => [file.replace(/^.*\/|\.vue$/g, ''), file]),
)

const pascalCase = (value: string) => value.replace(/(?:^|_)([a-z])/g, (_, letter: string) => letter.toUpperCase())

function declaredProps(file: string): string[] {
  const path = resolve(root, file)
  // The compiler resolves imported prop types from relative paths only.
  const theme = relative(dirname(path), resolve(root, 'layers/theme/app'))
  const source = readFileSync(path, 'utf8').replaceAll('\'#stir/', `'${theme}/`)
  const { descriptor } = parse(source, { filename: path })
  const { content } = compileScript(descriptor, {
    id: file,
    fs: {
      fileExists: name => statSync(name, { throwIfNoEntry: false })?.isFile() ?? false,
      readFile: name => readFileSync(name, 'utf8'),
    },
  })
  const compiled = content.match(/^ {2}props: \{\n([\s\S]*?)^ {2}\},$/m)?.[1] ?? ''

  return [...compiled.matchAll(/^ {4}(\w+): \{/gm)].map(match => match[1]!)
}

function readsSlot(source: string, name: string): boolean {
  return new RegExp(`<slot name="${name}"|[sS]lots\\??\\.${name}\\b|\\.slot\\('${name}'\\)`).test(source)
    // The slots toolkit's shorthand for the media slot.
    || (name === 'media' && source.includes('.mediaItems()'))
}

/** Everything Drupal sends for one paragraph type that Nuxt does not accept. */
function mismatches(bundle: string, names: ParagraphNames): string[] {
  const file = components.get(pascalCase(bundle))
  const others = readElsewhere[bundle] ?? []

  if (!file && !others.length) {
    return [`paragraph "${bundle}" has no component: add Paragraph/${pascalCase(bundle)}.vue or restore its name in Drupal`]
  }

  const props = new Set(file ? declaredProps(file) : [])
  const otherSource = others.map(path => readFileSync(resolve(root, path), 'utf8')).join('\n')
  const source = `${file ? readFileSync(resolve(root, file), 'utf8') : ''}\n${otherSource}`
  const where = file ?? others.join(', ')
  const reads = (name: string) => props.has(name)
    || new RegExp(`\\.${name}\\b`).test(otherSource)
    || ignored[bundle]?.includes(name)

  return [
    ...Object.entries(names.props)
      .filter(([name]) => !reads(name))
      .map(([name, field]) => `paragraph "${bundle}": Drupal sends "${name}" (${field}), which ${where} does not accept`),
    ...Object.entries(names.slots)
      .filter(([name]) => !readsSlot(source, name))
      .map(([name, field]) => `paragraph "${bundle}": Drupal sends the slot "${name}" (${field}), which ${where} does not show`),
  ]
}

describe('paragraph names shared with Drupal', () => {
  it.each(Object.entries(paragraphs))('%s has a component that accepts everything Drupal sends', (bundle, names) => {
    expect(names.element).toBe(`paragraph-${bundle.replaceAll('_', '-')}`)
    expect(mismatches(bundle, names)).toEqual([])
  })

  it('names a renamed paragraph, prop or slot', () => {
    const hero = paragraphs.hero!
    const { eyebrow, ...props } = hero.props
    const { media, ...slots } = hero.slots

    expect(mismatches('hero_banner', hero)[0]).toContain('paragraph "hero_banner" has no component')
    expect(mismatches('hero', {
      ...hero,
      props: { ...props, kicker: eyebrow! },
      slots: { ...slots, picture: media! },
    })).toEqual([
      expect.stringContaining('Drupal sends "kicker" (field_eyebrow)'),
      expect.stringContaining('Drupal sends the slot "picture" (field_media)'),
    ])
  })
})
