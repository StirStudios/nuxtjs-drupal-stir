# Stir Tools contract snapshot

`v1/` is a generated build/test snapshot whose source of truth is Stir Tools `contracts/v1`. It is not a browser runtime dependency.

Refresh it from a local Stir Tools checkout with:

```bash
pnpm contracts:sync /path/to/stir-tools/contracts/v1
```

The sync command validates manifest references and writes checksums to `snapshot.json`. Unit tests verify those checksums and validate every producer fixture against its declared JSON Schema. Runtime adapters and types may be backward-compatible with older payloads, but they must not contradict the producer contract.

The synchronized manifest is also the capability compatibility boundary: it
identifies the Drupal module that owns each optional payload family and keeps
Nuxt/Stir Tools releases independent within a compatible contract major.

`fixtures/paragraph-components.json` lists every paragraph type Stir Tools ships
with the props and slots it sends. `tests/contracts/paragraphComponents.spec.ts`
fails and names the type or field when no component accepts one. Paragraph types
or display changes that a client site adds itself are not covered.
