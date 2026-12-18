import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = resolve(import.meta.dirname, '../../scripts/duplicates/run.mjs')
const block = Array.from({ length: 12 }, (_, index) => `  total += values[${index}] * rate + offset`).join('\n')
const source = (name: string) => `export function ${name}(values: number[], rate: number, offset: number) {\n  let total = 0\n${block}\n  return total\n}\n`

describe('stir-duplicates', () => {
  let project: string
  const run = () => spawnSync(process.execPath, [script], { cwd: project, encoding: 'utf8' }).status

  beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), 'stir-duplicates-'))
  })
  afterEach(() => rmSync(project, { force: true, recursive: true }))

  it('passes without copies and fails once a block is copied', () => {
    mkdirSync(join(project, 'app'))
    mkdirSync(join(project, 'server'))
    writeFileSync(join(project, 'app/first.ts'), source('first'))
    expect(run()).toBe(0)

    writeFileSync(join(project, 'server/second.ts'), source('second'))
    expect(run()).toBe(1)
  })

  it('fails instead of passing when there is no code to check', () => {
    expect(run()).toBe(2)
  })
})
