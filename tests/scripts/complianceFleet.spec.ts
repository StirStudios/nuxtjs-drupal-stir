import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { findSites, formatReport } from '../../scripts/compliance/fleet.mjs'

let root = ''

async function project(path: string, inventory: string) {
  await mkdir(join(root, path, 'compliance'), { recursive: true })
  await writeFile(join(root, path, 'compliance/site.json'), inventory)
}

afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true })
})

describe('compliance fleet report', () => {
  it('finds every project with an inventory and marks starter templates', async () => {
    root = await mkdtemp(join(tmpdir(), 'fleet-'))
    await project('Alpha/alpha-nuxt', '{"version":1}')
    await project('Beta', '{"owner":{"domain":"REPLACE_DOMAIN"}}')
    await project('Gamma/node_modules/pkg', '{"version":1}')
    await mkdir(join(root, 'Delta/compliance'), { recursive: true })

    const sites = await findSites([root])

    expect(sites.map(site => [site.directory.slice(root.length + 1), site.template])).toEqual([
      ['Alpha/alpha-nuxt', false],
      ['Beta', true],
    ])
  })

  it('lists sites with errors first and marks an overdue review', () => {
    const report = formatReport([
      { name: 'clean', target: 'https://clean.test', nextReview: '2027-06-01', errors: [], warnings: [] },
      { name: 'late', target: 'https://late.test', nextReview: '2026-01-01', errors: ['Review overdue.'], warnings: ['No DNT.'] },
    ], '2026-12-20')

    const lines = report.split('\n')

    expect(lines[0]).toBe('Stir compliance fleet report: 2 site(s), 2026-12-20')
    expect(lines[3]).toMatch(/^late\s+1\s+1\s+2026-01-01 \(overdue\)$/)
    expect(lines[4]).toMatch(/^clean\s+0\s+0\s+2027-06-01$/)
    expect(report).toContain('late  https://late.test\n  ERROR Review overdue.\n  WARN  No DNT.')
    expect(report).not.toContain('clean  https://clean.test')
  })
})
