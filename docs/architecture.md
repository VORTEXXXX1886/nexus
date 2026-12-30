# NEXUS Architecture

NEXUS is five cooperating systems with narrow interfaces, so each
can evolve — or be replaced — independently. The v0.1.0
implementation is dependency-free TypeScript on Node (>= 22.6,
native type stripping); `crates/nexus-core` mirrors the same
contracts in Rust for the planned native runtime.

## 1. Intelligence Engine — `packages/intelligence`

- `ProviderRegistry`: named providers, each declaring kind
  (`cloud` / `local` / `mock`) and models with capabilities and
  optional per-token cost.
- `route()` / `routeBest()`: hard filters (routing mode, required
  capabilities, cost ceiling, availability) then a transparent
  score (capability coverage, cost, local preference; mock heavily
  penalised). Every candidate carries human-readable `reasons` —
  routing decisions are inspectable, not magic.
- `OpenAICompatibleProvider`: one client for every
  OpenAI-compatible endpoint (OpenAI, Anthropic, Gemini, DeepSeek,
  Mistral, xAI, Ollama, LM Studio, custom). Keys come from
  environment variables at call time and are never stored or logged.
- `MockProvider`: deterministic, offline; the test/demo fallback.

Design rule: no feature may depend on a single provider. Anything
provider-specific must hide behind the `Provider` interface.

## 2. Orchestration Engine — `packages/orchestrator`

- `AgentRegistry`: specialised agent definitions (role,
  capabilities, system prompt).
- Task DAG: tasks declare dependencies; `validateDag` refuses
  duplicates, unknown dependencies, and cycles. Invalid plans are
  rejected, never silently repaired.
- `executeDag`: dependency-ordered parallel execution with a
  concurrency limit, an event log (`started` / `completed` /
  `failed` / `skipped-checkpoint`), and JSON checkpointing after
  every completion. Resume reuses stored results instead of
  re-running finished work — the execution-recovery mechanism.
  Parallel-solutions exploration is expressed as sibling tasks
  feeding a comparison task.

## 3. Project Brain — `packages/memory`

- Append-only JSONL records: notes, decisions, executions,
  benchmarks. Transparent and diffable by design.
- Token-scored search (title 3 / tags 2 / body 1): honest,
  inspectable retrieval. Embeddings and a SQLite store are roadmap
  items behind the same interface.

## 4. Verification Engine — `packages/verification`

- `verifyCommand`: runs a command, captures exit code, duration,
  and SHA-256 hashes of stdout/stderr as evidence. Never throws on
  non-zero exit — failure is data.
- `claimReport`: a claim counts as supported only with passing
  evidence attached; labels alone are downgraded. Declines are
  reported separately and never counted as success. Support rate
  excludes declines.

## 5. Evolution Engine — `packages/evolution`

- `runBenchmark`: same suite against competing strategies;
  errors score 0 (measured failure, not a skip).
- JSONL run history, strategy ranking, and measured improvement
  deltas between runs. Self-improvement claims require these
  numbers.

## Cross-cutting

- **Local-first:** `local-only` routing keeps prompts on-device;
  memory, checkpoints, and history are plain files the user owns.
- **Security:** deny-by-default permissions for extensions
  (manifest-declared; loader/sandbox in phase 7), keys from env
  only, status-only provider errors. See SECURITY.md.
- **Honesty labelling:** roadmap components say so in their own
  READMEs and in the root status table.

## Data flow

```
user goal
  -> orchestrator builds/validates task DAG
  -> tasks call intelligence (router picks provider/model)
  -> results + decisions appended to Project Brain
  -> verification checks claims against command evidence
  -> evolution benchmarks strategies; history feeds routing/policy
  -> checkpoint after every task enables resume/replay
```
