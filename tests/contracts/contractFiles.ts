import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Ajv from 'ajv'

const root = resolve(process.cwd(), 'contracts/stir-tools/v1')

export function readContractJson<T = unknown>(path: string): T {
  return JSON.parse(readFileSync(resolve(root, path), 'utf8')) as T
}

/** What stops a payload from matching the schema Drupal's tests also use. */
export function contractErrors(payload: unknown, schema: string): string[] {
  const validate = new Ajv({ allErrors: true })
    .compile(readContractJson<object>(`schemas/${schema}.schema.json`))

  validate(payload)

  return (validate.errors ?? []).map(error => `${error.instancePath || '/'} ${error.message}`)
}
