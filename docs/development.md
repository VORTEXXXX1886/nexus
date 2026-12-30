# Developing NEXUS

## Setup

Node.js >= 22.6 (native TypeScript type stripping). There are no
dependencies to install.

```bash
node --test "tests/*.test.ts"
```

That single command is the whole test suite: no network, no API
keys, no fixtures to download. CI runs exactly this.

## Conventions

- **Erasable TypeScript only** in `packages/` and `tests/`: no
  enums, namespaces, or parameter properties, so Node can strip
  types without a build step. Use union types and `#private` fields.
- **Zero runtime dependencies** in the core packages. Propose new
  dependencies in an issue first, with the maintenance/security
  trade-off spelled out.
- **Honest labelling.** Roadmap code says so in its README and in
  the root status table. Never describe planned behaviour as
  working.
- **Evidence over labels.** Verification trusts recorded evidence;
  evolution trusts benchmark numbers. Follow the same rule in PRs.
- **Secrets:** environment variables only; never log keys; error
  messages carry status codes, not response bodies.

## Layout

- `packages/intelligence` — providers + router
- `packages/orchestrator` — agents, DAG execution, checkpoints
- `packages/memory` — Project Brain (JSONL)
- `packages/verification` — command evidence, claim reports
- `packages/evolution` — benchmark harness and history
- `crates/nexus-core` — Rust contract mirror (skeleton)
- `apps/desktop` — placeholder until phase 8
- `extensions/` — skill manifest format + example
- `tests/` — node:test suites, one per package

## Adding a provider preset

Add an entry to `PRESETS` in `packages/intelligence/src/index.ts`
with the OpenAI-compatible base URL, the env var name for the key
(omit for local servers), and a starter model list. Add a test if
behaviour differs from the standard client.

## Rust crate

`crates/nexus-core` mirrors the TypeScript contracts. It needs a
Rust toolchain to build (`cargo build` / `cargo test`); it is not
part of the Node test command.
