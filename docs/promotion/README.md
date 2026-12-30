# NEXUS Promotion Kit

Drafts for launch. These are marketing drafts, not product claims:
every statement below is limited to what v0.1.0 actually does.
Update the numbers (test count, providers) at posting time if they
have changed.

## One-line pitches

1. NEXUS: an open-source, model-independent agentic execution system — coordinate specialised agents across cloud and local models, with evidence-based verification.
2. Not another coding assistant: an open ecosystem for intelligent agent execution.
3. Bring your own models — OpenAI, Anthropic, Gemini, DeepSeek, Mistral, xAI, Ollama, LM Studio — NEXUS routes, orchestrates, remembers, and verifies.
4. Multi-agent orchestration with checkpoints, a persistent project brain, and claims checked against evidence. MIT-licensed, zero dependencies.

## Suggested GitHub repository settings

- **Description:** Open-source, model-independent agentic execution system — multi-agent orchestration, hybrid cloud/local model routing, persistent project brain, evidence-based verification.
- **Topics:** `ai-agents`, `agent-orchestration`, `multi-agent`, `llm`, `model-routing`, `local-first`, `ollama`, `openai-compatible`, `typescript`, `rust`, `mcp`, `autonomous-agents`
- **Website:** (none yet — add when docs site exists)
- Enable: Issues, Discussions (optional), private vulnerability reporting.

## GitHub release notes — v0.1.0

### NEXUS v0.1.0 — first public core

NEXUS is an open-source, model-independent agentic execution
system. This first release is a working core MVP: five systems,
zero dependencies, 23 tests, no API keys needed to try it.

**Working now**
- Intelligence: provider registry + capability/cost/availability
  router (local-only / cloud-only / hybrid), one
  OpenAI-compatible client, presets for OpenAI, Anthropic, Gemini,
  DeepSeek, Mistral, xAI, Ollama, and LM Studio.
- Orchestration: agent definitions, task DAGs with cycle refusal,
  parallel execution with concurrency limits, checkpoint/resume.
- Project Brain: persistent JSONL memory with decision/execution
  records and search.
- Verification: command evidence with output hashes;
  claim-vs-evidence reports where declines never count as success.
- Evolution: benchmark harness with strategy comparison and
  measured improvement history.

**Not yet (roadmap, labelled as such in the repo):** desktop app,
MCP tool loading, native Rust runtime, SQLite memory store.

Try it: `node --test "tests/*.test.ts"` (Node >= 22.6, nothing to
install). MIT licence. Feedback and contributors welcome — see
CONTRIBUTING.md.

## X / Twitter thread draft

1/ Introducing NEXUS — an open-source, model-independent agentic
execution system. Not another coding assistant: an open ecosystem
for intelligent agent execution. 🧵

2/ The problem: agent tools lock you to one provider, forget
everything between runs, and claim success without evidence.
NEXUS is built around five systems that fix each of those.

3/ Intelligence: one router across OpenAI, Anthropic, Gemini,
DeepSeek, Mistral, xAI, Ollama, LM Studio — by capability, cost,
and availability. Local-only mode keeps prompts on your machine.

4/ Orchestration: task DAGs, parallel execution, checkpoints.
Interrupt a run, resume from where it stopped. Invalid plans are
refused, never silently repaired.

5/ Project Brain: persistent memory of decisions and execution
history. Verification: claims checked against command evidence —
a correct decline never counts as a success.

6/ Evolution: benchmark competing strategies, keep the history,
improve only when the numbers say so.

7/ v0.1.0 is a working core MVP: zero dependencies, 23 tests, MIT.
Desktop app and MCP loading are roadmap — and labelled as such.
Real functionality over superficial features.

8/ Repo: <link>. Contributors welcome.

## Reddit / Hacker News post draft

**Title:** NEXUS — open-source, model-independent agentic execution system (v0.1.0 core MVP)

I've been building NEXUS, an agentic harness that coordinates
specialised agents across cloud and local models instead of tying
you to one provider. The first release is a deliberately small,
working core:

- A router that picks provider/model by capability, cost, and
  availability, with local-only / cloud-only / hybrid modes
  (presets for OpenAI, Anthropic, Gemini, DeepSeek, Mistral, xAI,
  Ollama, LM Studio; one OpenAI-compatible client).
- Task-DAG orchestration with parallel execution and
  checkpoint/resume.
- A persistent "Project Brain" (JSONL) for decisions and
  execution history, with search.
- Evidence-based verification: claims need passing command
  evidence; declines never count as success.
- A benchmark harness so strategy improvements are measured.

Zero dependencies, TypeScript on Node >= 22.6, 23 tests, MIT.
Honest status table in the README: desktop app, MCP loading, and
the Rust runtime are roadmap, not shipped. I'd value feedback on
the routing model and the verification approach especially.

Repo: <link>

## Launch checklist

- [ ] Create GitHub repo, push, set description + topics above
- [ ] Enable private vulnerability reporting (SECURITY.md points to it)
- [ ] Tag `v0.1.0`, publish release with the notes above
- [ ] Verify CI is green on the pushed commit before posting anywhere
- [ ] Post X thread, then Reddit/HN (stagger; reply to comments same day)
- [ ] Pin a "roadmap & honest status" issue linking docs/roadmap.md
