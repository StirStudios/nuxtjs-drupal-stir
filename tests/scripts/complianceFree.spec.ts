import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { evaluateFreeServices } from '../../scripts/compliance/discovery.mjs'
import { freeWebformFindings } from '../../scripts/compliance/webforms.mjs'

const audit = resolve('scripts/compliance/audit.mjs')

const signals = (modules: string[], extra = {}) => ({
  drupalConfig: true,
  modules: new Set(modules),
  configNames: new Set<string>(),
  userRegistration: 'admin_only',
  appConfig: '',
  envNames: new Set<string>(),
  ...extra,
})

const form = (settings: string, rest = '') => ({
  source: `id: contact\nstatus: open\n${rest}settings:\n${settings}`,
})
const safe = '  form_disable_remote_addr: true\n  purge: completed\n  purge_days: 730\n'

describe('free-level services', () => {
  it('asks the privacy page to cover simple services, with no inventory', () => {
    expect(evaluateFreeServices(signals(['stir_turnstile', 'symfony_mailer_lite']), {}, { privacy: 'We use Turnstile.' }).errors).toEqual([])
    expect(evaluateFreeServices(signals(['stir_turnstile']), {}, { privacy: 'Nothing.' }).errors).toEqual([
      'Cloudflare Turnstile is active, but the privacy document does not cover Cloudflare Turnstile.',
    ])
  })

  it('reports services that need the full audit', () => {
    const { errors } = evaluateFreeServices(
      signals(['stripe', 'stir_sendy', 'stir_layout_builder_paragraph_calendly'], { userRegistration: 'visitors' }),
      {},
      { privacy: 'payment, newsletter, Calendly, accounts, deleted' },
    )

    expect(errors).toHaveLength(4)
    expect(errors.every(message => message.includes('outgrown'))).toBe(true)
  })

  it('accepts an installed service recorded as unused', () => {
    const config = { technology: { inactive: { calendly: 'No page uses it.' } } }

    expect(evaluateFreeServices(signals(['stir_layout_builder_paragraph_calendly']), config, { privacy: '' }).errors).toEqual([])
  })
})

describe('free-level forms', () => {
  const findings = (forms: Array<{ source: string }>) => freeWebformFindings({ settingsSource: null, forms })

  it('passes a contact form that purges and stores no IP', () => {
    expect(findings([form(safe)])).toEqual([])
    expect(findings([{ source: 'id: old\nstatus: closed\n' }])).toEqual([])
  })

  it('reports IP storage, missing purging, uploads and mailing lists', () => {
    expect(findings([form('  purge: none\n')])).toHaveLength(2)
    expect(findings([form(safe, 'elements: |-\n  resume:\n    \'#type\': webform_document_file\n')])).toEqual([expect.stringContaining('file uploads')])
    expect(findings([form(safe, 'handlers:\n  list:\n    id: stir_sendy_subscribe\n')])).toEqual([expect.stringContaining('mailing list')])
  })
})

describe('free-level audit', () => {
  let root = ''

  afterEach(async () => {
    if (root) await rm(root, { recursive: true, force: true })
  })

  async function run(inventory: object) {
    root = await mkdtemp(join(tmpdir(), 'free-'))
    await mkdir(join(root, 'compliance'))
    await writeFile(join(root, 'compliance/site.json'), JSON.stringify(inventory))
    const { stdout } = spawnSync(process.execPath, [audit, '--json'], { cwd: root, encoding: 'utf8' })

    return JSON.parse(stdout) as { errors: string[] }
  }

  it('does not require the paid documents, inventory or review', async () => {
    const { errors } = await run({ version: 1, level: 'free', owner: { domain: 'http://127.0.0.1:1' } })

    expect(errors).toEqual([expect.stringContaining('/privacy-policy')])
  })

  it('rejects an unknown level and still runs the full audit', async () => {
    const { errors } = await run({ version: 1, level: 'basic', owner: { domain: 'http://127.0.0.1:1' } })

    expect(errors).toContain('level must be "free" when provided; leave it out for the full audit.')
    expect(errors).toContain('documents.terms must have a title and root-relative path.')
  })
})
