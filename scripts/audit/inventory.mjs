import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const output = resolve(root, 'docs/current-inventory.json')

function normalize(path) {
  return path.replaceAll('\\', '/')
}

// The inventory describes what is committed, read from git's index, so it
// is the same here as in CI: another session's uncommitted files and a local
// perf run never change it.
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
// Sorted folder by folder, as a directory walk lists them.
function byFolder(a, b) {
  const left = a.split('/')
  const right = b.split('/')

  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    if (left[index] !== right[index]) return left[index] < right[index] ? -1 : 1
  }
  return left.length - right.length
}
const tracked = git('ls-files', '--cached', '-z').split('\0').filter(Boolean).sort(byFolder)

function walk(path, predicate = () => true) {
  const prefix = normalize(relative(root, path))

  return tracked.filter(file => (!prefix || file.startsWith(`${prefix}/`)) && predicate(resolve(root, file)))
}

function indexed(path) {
  try {
    return git('show', `:${path}`)
  } catch {
    return null
  }
}

function layerFiles(segment, extensions) {
  return walk(resolve(root, 'layers'), file => {
    const normalized = normalize(file)
    return normalized.includes(`/app/${segment}/`)
      && extensions.some(extension => normalized.endsWith(extension))
  })
}

function serverRoute(path) {
  const match = path.match(/(?:^|\/)server\/(api|routes)\/(.+)\.(?:get|post|put|patch|delete|options|head)?\.?ts$/)

  if (!match) return null

  const prefix = match[1] === 'api' ? '/api' : ''
  let route = match[2]
    .replace(/\.(?:get|post|put|patch|delete|options|head)$/, '')
    .replace(/\/index$/, '')
    .replace(/\[\.\.\.[^\]]*\]/g, '**')
    .replace(/\[(.+?)\]/g, ':$1')

  route = `${prefix}/${route}`.replace(/\/$/, '')
  return route || '/'
}

function countByPrefix(files, pattern) {
  return Object.fromEntries(
    [...new Set(files.map(file => file.match(pattern)?.[1]).filter(Boolean))]
      .sort()
      .map(key => [key, files.filter(file => file.match(pattern)?.[1] === key).length]),
  )
}

const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
const components = layerFiles('components', ['.vue'])
const composables = layerFiles('composables', ['.ts', '.js'])
const utils = layerFiles('utils', ['.ts', '.js'])
const plugins = layerFiles('plugins', ['.ts', '.js'])
const middleware = layerFiles('middleware', ['.ts', '.js'])
const serverFiles = walk(root, file => normalize(file).includes('/server/') && /\.(?:ts|js)$/.test(file))
const routes = [...new Set(serverFiles.map(serverRoute).filter(Boolean))].sort()
const tests = walk(resolve(root, 'tests'), file => /\.(?:spec|test)\.(?:ts|js|mjs)$/.test(file))
const layers = existsSync(resolve(root, 'layers'))
  ? readdirSync(resolve(root, 'layers'))
      .filter(name => statSync(resolve(root, 'layers', name)).isDirectory())
      .sort()
  : []
const publicContractsPath = resolve(root, 'docs/public-contracts.json')
const publicContract = existsSync(publicContractsPath)
  ? JSON.parse(readFileSync(publicContractsPath, 'utf8'))
  : null
const perfReport = indexed('docs/perf-report.latest.json')
const performanceReport = perfReport ? JSON.parse(perfReport) : null

const inventory = {
  schemaVersion: 2,
  package: {
    name: packageJson.name,
    version: packageJson.version,
    packageManager: packageJson.packageManager,
    engines: packageJson.engines,
  },
  layers,
  dependencies: {
    production: Object.keys(packageJson.dependencies ?? {}).sort(),
    development: Object.keys(packageJson.devDependencies ?? {}).sort(),
  },
  scripts: Object.keys(packageJson.scripts ?? {}).sort(),
  registrationSurface: {
    components,
    composables,
    utils,
    plugins,
    middleware,
    serverRoutes: routes,
  },
  publicApiSurface: {
    stable: {
      aliases: publicContract?.preferredAliases ?? [],
      packageExports: publicContract?.packageExports ?? [],
      composables: publicContract?.publicComposables ?? [],
    },
    compatibility: {
      aliases: publicContract?.compatibilityAliases ?? [],
      autoRegisteredComponents: components,
      autoImportedComposables: composables,
      autoImportedUtils: utils,
    },
    candidateDeprecations: publicContract?.candidateDeprecations ?? [],
    removalPolicy: publicContract?.removalPolicy ?? null,
  },
  counts: {
    components: components.length,
    composables: composables.length,
    utils: utils.length,
    plugins: plugins.length,
    middleware: middleware.length,
    serverRoutes: routes.length,
    productionDependencies: Object.keys(packageJson.dependencies ?? {}).length,
    developmentDependencies: Object.keys(packageJson.devDependencies ?? {}).length,
    tests: tests.length,
    testsByArea: countByPrefix(tests, /^tests\/([^/]+)/),
  },
  tests,
  documentedPublicContract: publicContract,
  performanceBaseline: performanceReport
    ? {
        schemaVersion: performanceReport.schemaVersion,
        initialClient: {
          sizeKb: performanceReport.initialClient?.sizeKb,
          gzipKb: performanceReport.initialClient?.gzipKb,
          assets: performanceReport.initialClient?.assets,
        },
        totalOutputSize: performanceReport.totalOutputSize,
        topClientChunks: performanceReport.topClientChunks,
      }
    : null,
}

const serialized = `${JSON.stringify(inventory, null, 2)}\n`

if (process.argv.includes('--check')) {
  const current = existsSync(output) ? readFileSync(output, 'utf8') : ''

  if (current !== serialized) {
    console.error(`${normalize(relative(root, output))} is stale. Run pnpm audit:inventory.`)
    process.exit(1)
  }

  console.log(`${normalize(relative(root, output))} is current.`)
} else {
  writeFileSync(output, serialized)
  console.log(`Wrote ${normalize(relative(root, output))}`)
}
