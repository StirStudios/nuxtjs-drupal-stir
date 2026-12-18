#!/usr/bin/env node
/**
 * Fails when a block of code appears twice in this project. The layer and
 * every client site run it, so they share one set of limits. Extract the
 * shared part rather than raising them.
 *
 * Usage: stir-duplicates, from the project root.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const directories = ['app', 'server', 'layers', 'shared', 'config'].filter((name) => existsSync(name))

if (directories.length === 0) {
  console.error('stir-duplicates found no code here; run it from the project root.')
  process.exit(2)
}

const { status } = spawnSync(process.execPath, [
  fileURLToPath(import.meta.resolve('jscpd/run-jscpd.js')),
  ...directories,
  '--min-tokens', '60',
  '--min-lines', '6',
  '--threshold', '0',
  '--ignore', '**/node_modules/**,**/.nuxt/**,**/.output/**',
  '--reporters', 'console',
], { stdio: 'inherit' })

process.exit(status ?? 1)
