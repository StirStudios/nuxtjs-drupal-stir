import { spawn } from 'node:child_process'
import { access, cp, mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'

import { assertPackedMenus, prepareLiveLikeConsumer } from './packed-menus.mjs'
import { assertPresetComponents } from './preset-components.mjs'
import { assertPresetOutput } from './preset-output.mjs'

const rootDir = resolve('.')
const fixtureDir = resolve('tests/fixtures/consumer-app/app')
const consumerLayers = [
  { label: 'root', specifier: '@stir/base' },
  { label: 'minimal', specifier: '@stir/base/presets/minimal' },
  { label: 'full', specifier: '@stir/base/presets/full' },
]
const keepTemporary = process.argv.includes('--keep-temporary')
// Includes a 10 KB allowance for the required GPL text and licensing/onboarding notices.
// This download-archive limit is separate from the browser JavaScript budgets.
// It exists to catch an accidentally published directory rather than to police
// kilobytes of feature code, so it keeps headroom above the current archive.
// Raised from 420,000 when feature work reached it (420,055 bytes in October
// 2026), and from 450,000 for the image delivery work (450,345 bytes in
// November 2026), and from 480,000 for the wider Stir Tools contract (480,498
// bytes in December 2026), and from 515,000 for on-page editing (reordering,
// inline text and media, 520,059 bytes in December 2026), and from 555,000
// for video choosing and the tile Reorder window (556,892 bytes in December
// 2026), each time keeping about 7% headroom.
const maxArchiveBytes = 595_000

function run(command, args, cwd, environment = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...environment },
      stdio: ['inherit', 'pipe', 'pipe'],
    })
    let output = ''

    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk) => {
        const text = chunk.toString()
        output += text
        process.stdout.write(text)
      })
    }

    child.on('error', reject)
    child.on('exit', (code) => {
      if (output.includes('Cannot extend config from')) {
        reject(new Error('Packed layer could not be resolved by the consumer'))
      } else if (code === 0) resolvePromise(output)
      else reject(new Error(`${command} ${args.join(' ')} failed with exit code ${String(code)}`))
    })
  })
}

async function pathExists(path) {
  return access(path).then(() => true, () => false)
}

async function main() {
  const temporaryRoot = await mkdtemp(join(tmpdir(), 'stir-packed-consumer-'))

  try {
    await run('pnpm', ['pack', '--pack-destination', temporaryRoot], rootDir)
    const archives = (await readdir(temporaryRoot)).filter(file => file.endsWith('.tgz'))
    if (archives.length !== 1) throw new Error('Expected one packed layer archive')

    const archivePath = join(temporaryRoot, archives[0])
    const archiveSize = (await stat(archivePath)).size
    const archiveEntries = String(
      await run('tar', ['-tzf', archivePath], rootDir),
    ).trim().split('\n')

    if (archiveSize > maxArchiveBytes) {
      throw new Error(
        `Packed layer is ${archiveSize} bytes; the published budget is ${maxArchiveBytes} bytes.`,
      )
    }

    for (const excludedPath of [
      'package/.github/',
      'package/docs/',
      'package/tests/',
    ]) {
      if (archiveEntries.some(entry => entry.startsWith(excludedPath))) {
        throw new Error(`Packed layer includes repository-only path ${excludedPath}.`)
      }
    }

    const unexpectedScripts = archiveEntries.filter(entry =>
      entry.startsWith('package/scripts/')
      && !entry.startsWith('package/scripts/a11y/')
      && !entry.startsWith('package/scripts/compliance/')
      && !entry.startsWith('package/scripts/duplicates/')
      && !entry.startsWith('package/scripts/menus/')
      && !entry.startsWith('package/scripts/seo/')
      // The stir-perf bin and the module it imports; the other perf scripts
      // are repository-only.
      && entry !== 'package/scripts/perf/audit.mjs'
      && entry !== 'package/scripts/perf/imageResolution.mjs',
    )
    if (unexpectedScripts.length > 0) {
      throw new Error(
        `Packed layer includes repository-only script ${unexpectedScripts[0]}.`,
      )
    }

    for (const requiredPath of [
      'package/LICENSE',
      'package/contracts/stir-tools/v1/manifest.json',
      'package/layers/platform/nuxt.config.ts',
      'package/layers/theme/nuxt.config.ts',
      'package/presets/minimal/nuxt.config.ts',
      'package/presets/full/nuxt.config.ts',
      'package/scripts/a11y/run.mjs',
      'package/scripts/compliance/audit.mjs',
      'package/scripts/compliance/init.mjs',
      'package/scripts/compliance/templates/site.json',
      'package/scripts/compliance/templates/REVIEW.md',
      'package/scripts/duplicates/run.mjs',
      'package/scripts/menus/browserRendered.mjs',
      'package/scripts/menus/check.mjs',
      'package/scripts/perf/audit.mjs',
      'package/scripts/perf/imageResolution.mjs',
      'package/scripts/seo/audit.mjs',
      'package/scripts/seo/html.mjs',
      'package/nuxt.config.ts',
    ]) {
      if (!archiveEntries.includes(requiredPath)) {
        throw new Error(`Packed layer is missing required path ${requiredPath}.`)
      }
    }

    const rootPackage = JSON.parse(await readFile(resolve('package.json'), 'utf8'))
    const consumerDir = join(temporaryRoot, 'consumer')
    await mkdir(consumerDir)
    await cp(fixtureDir, join(consumerDir, 'app'), { recursive: true })
    await writeFile(
      join(consumerDir, 'tsconfig.json'),
      `${JSON.stringify({ extends: './.nuxt/tsconfig.json' }, null, 2)}\n`,
    )
    await writeFile(
      join(consumerDir, 'package.json'),
      `${JSON.stringify({
        name: 'stir-packed-consumer',
        private: true,
        type: 'module',
        packageManager: rootPackage.packageManager,
        scripts: {
          build: 'nuxi build',
          typecheck: 'nuxi typecheck',
        },
        dependencies: {
          '@stir/base': `file:${archivePath}`,
          nuxt: rootPackage.dependencies.nuxt,
        },
        devDependencies: {
          typescript: rootPackage.devDependencies.typescript,
          'vue-tsc': rootPackage.devDependencies['vue-tsc'],
        },
      }, null, 2)}\n`,
    )

    // pnpm 11 refuses an install whose packages' build scripts are neither
    // allowed nor denied; the consumer takes the layer's own allowBuilds.
    const rootWorkspace = await readFile(resolve('pnpm-workspace.yaml'), 'utf8')
    const allowBuilds = rootWorkspace.match(/^allowBuilds:\n(?: {2}.*\n)+/m)?.[0]
    if (!allowBuilds) throw new Error('pnpm-workspace.yaml has no allowBuilds block.')
    await writeFile(join(consumerDir, 'pnpm-workspace.yaml'), `packages:\n  - .\n\n${allowBuilds}`)

    await run('pnpm', ['install', '--no-frozen-lockfile'], consumerDir)
    const installedConsumerPackage = JSON.parse(
      await readFile(join(consumerDir, 'package.json'), 'utf8'),
    )
    if (installedConsumerPackage.dependencies?.nuxt !== rootPackage.dependencies.nuxt) {
      throw new Error('Packed consumer must declare the supported Nuxt runtime.')
    }
    if (!await pathExists(join(consumerDir, 'node_modules/.bin/stir-a11y'))) {
      throw new Error('Packed layer did not expose the stir-a11y executable.')
    }
    for (const executable of ['stir-compliance', 'stir-compliance-init', 'stir-duplicates', 'stir-menus', 'stir-seo']) {
      if (!await pathExists(join(consumerDir, `node_modules/.bin/${executable}`))) {
        throw new Error(`Packed layer did not expose the ${executable} executable.`)
      }
    }
    const complianceDir = join(consumerDir, 'compliance')
    const complianceReview = join(complianceDir, 'REVIEW.md')
    const discoveryMarker = '<!-- stir-compliance-discovery:v1 -->'
    const accessibilityMarker = '<!-- stir-compliance-accessibility:v1 -->'
    const seoMarker = '<!-- stir-compliance-seo:v1 -->'
    await mkdir(complianceDir, { recursive: true })

    for (const legacyReview of [
      '# Compliance Review\n\n## Human confirmations\n\n- Keep this project note.\n',
      '# Compliance Review\n\n## Required service discovery\n\nOld discovery instructions.\n\n## Human confirmations\n\n- Keep this project note.\n',
    ]) {
      await writeFile(complianceReview, legacyReview)
      await run('pnpm', ['exec', 'stir-compliance-init'], consumerDir)
      const migratedReview = await readFile(complianceReview, 'utf8')

      if (!migratedReview.includes(discoveryMarker)) {
        throw new Error('Compliance initialization did not install the discovery migration marker.')
      }
      if (!migratedReview.includes(accessibilityMarker)) {
        throw new Error('Compliance initialization did not install the accessibility migration marker.')
      }
      if (!migratedReview.includes(seoMarker)) {
        throw new Error('Compliance initialization did not install the SEO migration marker.')
      }
      if (migratedReview.split('## Required service discovery').length !== 2) {
        throw new Error('Compliance initialization duplicated the service-discovery section.')
      }
      if (migratedReview.split('## Required accessibility review').length !== 2) {
        throw new Error('Compliance initialization duplicated the accessibility-review section.')
      }
      if (migratedReview.split('## Required SEO review').length !== 2) {
        throw new Error('Compliance initialization duplicated the SEO-review section.')
      }
      if (!migratedReview.includes('- Keep this project note.')) {
        throw new Error('Compliance initialization removed project-specific review content.')
      }
    }
    for (const layer of consumerLayers) {
      // Each entry point is an independent consumer contract. Do not let Nuxt's
      // generated component, import, or app-config types leak across them.
      await rm(join(consumerDir, '.nuxt'), { recursive: true, force: true })
      await rm(join(consumerDir, '.output'), { recursive: true, force: true })
      await writeFile(
        join(consumerDir, 'nuxt.config.ts'),
        `export default defineNuxtConfig({ extends: ['${layer.specifier}'] })\n`,
      )
      if (layer.label === 'full') await prepareLiveLikeConsumer(consumerDir)
      await run('pnpm', ['typecheck'], consumerDir)
      await assertPresetComponents(consumerDir, layer.label)
      await run('pnpm', ['build'], consumerDir, { STIR_PERF_ANALYZE: 'true' })
      await assertPresetOutput(consumerDir, layer.label)
      const installedReport = join(
        consumerDir,
        'node_modules/@stir/base/.audit/client-entry-modules.json',
      )
      if (await pathExists(installedReport)) {
        throw new Error(
          `Packed ${layer.label} consumer registered the repository diagnostics writer.`,
        )
      }
      if (layer.label === 'full') {
        await assertPackedMenus(consumerDir)
        // Check ordinary project and project-layer overrides without another build.
        for (const owner of ['app', 'custom-layer/app']) {
          const componentsDir = join(consumerDir, owner, 'components')
          await mkdir(componentsDir, { recursive: true })
          for (const name of ['EditLink', 'DrupalTabs', 'AppIntegrations']) {
            await writeFile(join(componentsDir, `${name}.vue`), '<template><div>Consumer override</div></template>\n')
          }
          if (owner.startsWith('custom-layer')) {
            await writeFile(join(consumerDir, 'custom-layer/nuxt.config.ts'), 'export default defineNuxtConfig({})\n')
          }
          await writeFile(join(consumerDir, 'nuxt.config.ts'), `export default defineNuxtConfig({
            extends: [${owner.startsWith('custom-layer') ? "'./custom-layer', " : ''}'${layer.specifier}'],
            spaLoadingTemplate: false,
            hooks: { ready(nuxt) { if (nuxt.options.spaLoadingTemplate !== false) throw new Error('Disabled SPA loader was overwritten') } },
          })\n`)
          await run('pnpm', ['exec', 'nuxi', 'prepare'], consumerDir)
          const declarations = await readFile(join(consumerDir, '.nuxt/components.d.ts'), 'utf8')
          for (const name of ['EditLink', 'DrupalTabs', 'AppIntegrations']) {
            if (!declarations.includes(`${owner}/components/${name}.vue`)) throw new Error(`${owner} override lost: ${name}`)
          }
          await rm(componentsDir, { recursive: true, force: true })
        }
      }
      console.log(`Packed ${layer.label} consumer validation passed.`)
    }
  } finally {
    if (keepTemporary) console.log(`Temporary consumer retained at ${temporaryRoot}`)
    else await rm(temporaryRoot, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
})
