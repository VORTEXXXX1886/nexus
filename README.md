# NEXUS

**An open-source, model-independent agentic execution system.**

NEXUS is a next-generation agentic harness designed to coordinate
intelligent AI agents to research, plan, code, automate and execute
complex tasks.

Rather than functioning as another AI coding assistant, NEXUS aims
to provide a universal environment for autonomous AI execution.

> **Honest status:** NEXUS is at v0.1.0 — a working core MVP, not a
> finished platform. The five core systems run and are tested today
> (see the status table). The desktop app, MCP tool loading, and the
> native Rust runtime are roadmap items and are labelled as such
> wherever they appear. We would rather ship a small thing that
> works than claim a large thing that doesn't.

## Core Features

- **Multi-Agent Orchestration:** Coordinate specialised agents, delegate tasks and execute workflows in parallel.
- **Hybrid AI Models:** Connect cloud AI providers through API keys and locally hosted models.
- **Intelligent Model Routing:** Select models based on task requirements, capabilities, availability and cost.
- **Model Independence:** Support multiple providers without depending on a single commercial AI model.
- **Persistent Project Brain:** Maintain project knowledge, architectural decisions, memory and execution history.
- **Parallel Solutions:** Explore and compare multiple approaches to complex problems.
- **Agent Evolution:** Improve execution strategies through benchmarking and measurable feedback.
- **Evidence-Based Verification:** Validate completed tasks using tests, execution results and independent reviews.
- **Execution Recovery:** Support checkpoints, interrupted-task recovery and execution replay.
- **Extensible Skills:** Support custom tools, MCP integrations and community-developed extensions.
- **Universal Execution:** Support coding, research, browser automation, application development and other workflows.
- **Privacy and Security:** Provide local-first operation, sandboxing and configurable permissions.

## Status: what works now vs roadmap

| System | Working in v0.1.0 | Roadmap |
| --- | --- | --- |
| Intelligence | Provider registry, capability/cost/availability router (local-only / cloud-only / hybrid), OpenAI-compatible client, presets for OpenAI, Anthropic, Gemini, DeepSeek, Mistral, xAI, Ollama, LM Studio, deterministic mock provider | Streaming, tool-call normalisation, per-provider native clients |
| Orchestration | Agent definitions, task DAG with cycle/unknown-dependency refusal, parallel execution with concurrency limit, checkpoint/resume, event log | Agent-to-agent messaging, dynamic task generation |
| Project Brain | Append-only JSONL store, decision/execution records, token-scored search | SQLite store, embeddings, consolidation |
| Verification | Command evidence (exit code + output hashes), claim-vs-evidence report, declines never counted as success | Independent reviewer agents, replay verification |
| Evolution | Benchmark harness, strategy comparison, JSONL run history, measured improvement deltas | Automated strategy search |
| Native core | Rust crate skeleton with core types (`crates/nexus-core`, not yet compiled in CI) | Full Rust runtime |
| Desktop | Static placeholder page | Tauri + React app (phase 8) |
| Extensions | Skill manifest format + example | Loader, MCP integration, sandbox enforcement |

## Quickstart

Requires Node.js >= 22.6 (for native TypeScript type stripping).
Zero dependencies — nothing to install.

```bash
git clone <this-repo>
cd nexus
node --test "tests/*.test.ts"   # 23 tests, no network, no API keys
```

Use the router and orchestrator from your own script:

```ts
import {
  ProviderRegistry, MockProvider, presetProvider, routeBest,
} from "./packages/intelligence/src/index.ts";
import { executeDag } from "./packages/orchestrator/src/index.ts";

const registry = new ProviderRegistry()
  .register(presetProvider("ollama"))       // local, no key needed
  .register(presetProvider("openai"))       // key from OPENAI_API_KEY
  .register(new MockProvider());            // offline fallback

const best = await routeBest(registry, {
  capabilities: ["chat", "code"],
  mode: "hybrid",
  preferLocal: true,
});
console.log(best.provider.id, best.model.id, best.reasons);

const { results } = await executeDag(
  [
    { id: "research", run: async () => "findings" },
    { id: "draft", deps: ["research"], run: async (ctx) => `draft from ${ctx.results.get("research")}` },
    { id: "review", deps: ["draft"], run: async () => "reviewed" },
  ],
  { concurrency: 2, checkpointPath: "checkpoint.json" },
);
```

## AI Model Support

**Cloud providers:** OpenAI, Anthropic, Google Gemini, DeepSeek,
Mistral, xAI, and any custom OpenAI-compatible endpoint.

**Local inference:** Ollama, LM Studio, and OpenAI-compatible local
servers.

Configure your own API keys via environment variables — keys are
read at call time, never stored in config files, and never logged:

```bash
export OPENAI_API_KEY="..."      # your key
export ANTHROPIC_API_KEY="..."
export GEMINI_API_KEY="..."
export DEEPSEEK_API_KEY="..."
export MISTRAL_API_KEY="..."
export XAI_API_KEY="..."
# Ollama / LM Studio need no key — just run them locally.
```

Choose local-only, cloud-only, or hybrid operation per route
request. Free and open-weight models are supported wherever a
provider serves them (notably via Ollama / LM Studio).

## Architecture

NEXUS is built around five primary systems:

1. **Intelligence Engine** — Model integrations, routing and context management. (`packages/intelligence`)
2. **Orchestration Engine** — Agent creation, delegation and coordination. (`packages/orchestrator`)
3. **Project Brain** — Persistent memory and project intelligence. (`packages/memory`)
4. **Verification Engine** — Testing, evidence and execution recovery. (`packages/verification`)
5. **Evolution Engine** — Benchmarking and controlled self-improvement. (`packages/evolution`)

```mermaid
flowchart LR
  User --> Orchestrator
  Orchestrator --> Intelligence
  Intelligence --> Cloud[Cloud providers]
  Intelligence --> Local[Local models]
  Orchestrator --> Brain[Project Brain]
  Orchestrator --> Verification
  Verification --> Evolution
  Evolution --> Brain
```

See [docs/architecture.md](docs/architecture.md) for detail and
[docs/roadmap.md](docs/roadmap.md) for the phased plan with exit
criteria.

## Development Philosophy

- Open-source and community-driven.
- Modular and extensible architecture.
- Model-provider independence.
- Local-first where practical.
- Security and user control by design.
- Real functionality over superficial features.
- Measurable reliability over unsupported performance claims.

## Development Roadmap

1. Core runtime and architecture.
2. Cloud and local model integrations.
3. Agent execution and orchestration.
4. Persistent project memory.
5. Verification and recovery.
6. Parallel execution and agent evolution.
7. Universal tools and integrations.
8. Desktop interface and extension ecosystem.

Development priorities may evolve as the project grows. Each phase
has explicit exit criteria in [docs/roadmap.md](docs/roadmap.md).

## Technology

Rust, TypeScript, React and SQLite, with final architectural
decisions guided by maintainability, performance and security.
The v0.1.0 core is dependency-free TypeScript on Node; the Rust
crate mirrors the same contracts for the native runtime.

## Repository layout

```
nexus/
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── docs/
│   ├── architecture.md
│   ├── roadmap.md
│   └── development.md
├── crates/
│   └── nexus-core/
├── packages/
│   ├── intelligence/
│   ├── orchestrator/
│   ├── memory/
│   ├── verification/
│   └── evolution/
├── apps/
│   └── desktop/
├── extensions/
└── tests/
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues and pull requests
welcome — please keep claims measurable and tests green.

## Vision

NEXUS aims to become an independent, extensible and reliable
agentic execution platform where AI agents can collaborate, learn
from execution outcomes, and complete complex objectives across
different environments.

**Not another coding assistant. An open ecosystem for intelligent
agent execution.**

## Licence

MIT — see [LICENSE](LICENSE).
