# NEXUS Roadmap

Eight phases. A phase is done when its exit criteria are met and
evidenced by tests or benchmark results — not when code merely
exists. Priorities may evolve; criteria changes are recorded as
decisions in the Project Brain.

## Phase 1 — Core runtime and architecture
Status: **MVP done (v0.1.0)**; native runtime pending.
- [x] Five-system package layout with narrow interfaces
- [x] Dependency-free TypeScript core, tested
- [ ] Rust `nexus-core` compiled in CI; runtime parity plan
Exit: core contracts stable; CI green on Node and Rust.

## Phase 2 — Cloud and local model integrations
Status: **MVP done** (OpenAI-compatible client + 8 presets).
- [ ] Streaming responses
- [ ] Tool-call normalisation across providers
- [ ] Availability/health probing per provider
Exit: same task suite passes against one cloud and one local
provider via the benchmark harness.

## Phase 3 — Agent execution and orchestration
Status: **MVP done** (DAG, parallelism, checkpoint/resume).
- [ ] Agent-to-agent messaging
- [ ] Dynamic task generation from agent output, with validation
- [ ] Human approval gates as first-class task types
Exit: a multi-agent workflow completes end-to-end with an event
log and a mid-run interruption resumed from checkpoint.

## Phase 4 — Persistent project memory
Status: **MVP done** (JSONL brain + search).
- [ ] SQLite store behind the same interface
- [ ] Embedding-based retrieval alongside token scoring
- [ ] Consolidation: summarise execution history into decisions
Exit: retrieval quality measured on a labelled query set; SQLite
and JSONL stores pass the same test suite.

## Phase 5 — Verification and recovery
Status: **MVP done** (command evidence, claim reports).
- [ ] Independent reviewer agents (different provider than author)
- [ ] Execution replay from checkpoint + event log
Exit: a seeded-defect suite is caught by verification at a measured
rate, reported in the benchmark history.

## Phase 6 — Parallel execution and agent evolution
Status: **MVP done** (benchmark harness, history, deltas).
- [ ] Parallel-solutions comparison built into orchestration
- [ ] Automated strategy search gated by benchmark improvement
Exit: an evolved strategy beats its baseline on a held-out suite,
with the delta recorded — or the search reports no improvement.

## Phase 7 — Universal tools and integrations
Status: manifest format defined; loader pending.
- [ ] Skill loader with deny-by-default permission enforcement
- [ ] MCP client integration
- [ ] Browser/research tool adapters
Exit: example skill and one MCP server run under granted
permissions only; ungranted access is refused in tests.

## Phase 8 — Desktop interface and extension ecosystem
Status: placeholder page only.
- [ ] Tauri + React desktop app (execution view, brain browser,
      verification evidence, provider settings)
- [ ] Extension packaging and discovery
Exit: desktop app drives the same core packages; no core logic
duplicated in the UI layer.
