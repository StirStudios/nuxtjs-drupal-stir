#!/usr/bin/env node

// Audits every project under the given folders that has a compliance
// inventory and prints one report. Projects join by having
// compliance/site.json, so no site list is kept anywhere.

import { execFile } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const skipped = new Set(['.git', '.nuxt', '.output', '.ddev', 'node_modules', 'vendor', 'web', 'dist', 'coverage'])
const auditScript = fileURLToPath(new URL('./audit.mjs', import.meta.url))

/**
 * Finds project folders that hold compliance/site.json, up to `depth` levels
 * below each root.
 */
export async function findSites(roots, depth = 4) {
  const sites = []
  async function walk(directory, level) {
    let entries
    try {
      entries = await readdir(directory, { withFileTypes: true })
    } catch {
      return
    }
    if (entries.some(entry => entry.isDirectory() && entry.name === 'compliance')) {
      try {
        const source = await readFile(resolve(directory, 'compliance/site.json'), 'utf8')
        sites.push({ directory, template: source.includes('REPLACE_') })
        return
      } catch {
        // A compliance folder without an inventory is not a site.
      }
    }
    if (level >= depth) return
    for (const entry of entries) {
      if (entry.isDirectory() && !skipped.has(entry.name) && !entry.name.startsWith('.')) {
        await walk(resolve(directory, entry.name), level + 1)
      }
    }
  }
  for (const root of roots) await walk(resolve(root), 0)
  return sites.sort((a, b) => a.directory.localeCompare(b.directory))
}

function auditSite(directory) {
  return new Promise((done) => {
    execFile(process.execPath, [auditScript, '--json'], { cwd: directory, timeout: 120_000, maxBuffer: 4 * 1024 * 1024 }, (failure, stdout) => {
      try {
        done(JSON.parse(stdout.trim().split('\n').at(-1)))
      } catch {
        done({ target: '', nextReview: '', warnings: [], errors: [`The audit did not finish: ${failure?.message ?? 'no output'}`] })
      }
    })
  })
}

/**
 * Formats audited sites as one plain-text report, sites with errors first.
 */
export function formatReport(results, today = new Date().toISOString().slice(0, 10)) {
  const ordered = [...results].sort((a, b) => b.errors.length - a.errors.length || a.name.localeCompare(b.name))
  const width = Math.max(4, ...ordered.map(site => site.name.length))
  const lines = [
    `Stir compliance fleet report: ${ordered.length} site(s), ${today}`,
    '',
    `${'SITE'.padEnd(width)}  ERRORS  WARNINGS  NEXT REVIEW`,
  ]
  for (const site of ordered) {
    const due = site.nextReview && site.nextReview < today ? `${site.nextReview} (overdue)` : site.nextReview || '-'
    lines.push(`${site.name.padEnd(width)}  ${String(site.errors.length).padEnd(6)}  ${String(site.warnings.length).padEnd(8)}  ${due}`)
  }
  for (const site of ordered) {
    if (!site.errors.length && !site.warnings.length) continue
    lines.push('', `${site.name}${site.target ? `  ${site.target}` : ''}`)
    for (const message of site.errors) lines.push(`  ERROR ${message}`)
    for (const message of site.warnings) lines.push(`  WARN  ${message}`)
  }
  return lines.join('\n')
}

async function main() {
  const roots = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
  if (!roots.length) roots.push(process.cwd())
  const sites = await findSites(roots)
  const label = directory => {
    const root = roots.map(path => resolve(path)).find(path => directory.startsWith(path))
    return relative(root ?? process.cwd(), directory) || directory
  }

  const audited = sites.filter(site => !site.template)
  const results = []
  for (let index = 0; index < audited.length; index += 4) {
    const batch = audited.slice(index, index + 4)
    results.push(...await Promise.all(batch.map(async site => ({ name: label(site.directory), ...await auditSite(site.directory) }))))
  }

  console.log(formatReport(results))
  const templates = sites.filter(site => site.template).map(site => label(site.directory))
  if (templates.length) console.log(`\nSkipped starter templates: ${templates.join(', ')}`)
  if (!sites.length) console.log('No compliance/site.json found.')
  if (results.some(site => site.errors.length)) process.exitCode = 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
