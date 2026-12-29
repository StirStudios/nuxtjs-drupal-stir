import { describe, expect, it } from 'vitest'
import {
  buildAssetsDirectory,
  commaSeparatedEnvironment,
  enabledUnlessFalseEnvironment,
  normalizeEnvironmentUrl,
  positiveIntegerEnvironment,
} from '../../config/runtime'
import { buildSitemapModuleOptions } from '../../config/sitemap'

describe('root configuration helpers', () => {
  it('normalizes environment values', () => {
    expect(normalizeEnvironmentUrl('https://example.com///')).toBe('https://example.com')
    expect(normalizeEnvironmentUrl(undefined)).toBe('')
    expect(positiveIntegerEnvironment('12', 5)).toBe(12)
    expect(positiveIntegerEnvironment('0', 5)).toBe(5)
    expect(positiveIntegerEnvironment('invalid', 5)).toBe(5)
    expect(commaSeparatedEnvironment('SESSa, SESSb ,')).toEqual(['SESSa', 'SESSb'])
  })

  it('builds sitemap sources only when Drupal is configured', () => {
    expect(buildSitemapModuleOptions('').sources).toEqual([])
    expect(buildSitemapModuleOptions('https://drupal.example').sources).toEqual([
      '/api/sitemap',
    ])
  })

  it('keeps the styled sitemap view on', () => {
    expect(buildSitemapModuleOptions('').xsl).toBe('/__sitemap__/style.xsl')
  })
})

describe('enabledUnlessFalseEnvironment', () => {
  it('stays on unless the setting is false', () => {
    expect(enabledUnlessFalseEnvironment(undefined)).toBe(true)
    expect(enabledUnlessFalseEnvironment('')).toBe(true)
    expect(enabledUnlessFalseEnvironment('true')).toBe(true)
    expect(enabledUnlessFalseEnvironment('false')).toBe(false)
    expect(enabledUnlessFalseEnvironment(' FALSE ')).toBe(false)
  })
})

describe('buildAssetsDirectory', () => {
  it('names the folder after the deploy, so each build has its own', () => {
    expect(buildAssetsDirectory(undefined, '0123456789abcdef0123456789abcdef01234567\n')).toBe('/_nuxt/0123456789ab/')
    expect(buildAssetsDirectory('20261120120000', 'abc')).toBe('/_nuxt/20261120120000/')
  })

  it('keeps /_nuxt/ without a build ID or with an unsafe one', () => {
    expect(buildAssetsDirectory(undefined, undefined)).toBeUndefined()
    expect(buildAssetsDirectory(' ', '')).toBeUndefined()
    expect(buildAssetsDirectory('..', undefined)).toBeUndefined()
  })
})
