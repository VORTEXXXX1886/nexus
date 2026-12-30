# NEXUS Desktop Harness

**Status: working harness UI (browser) + Tauri native shell scaffold.**
The UI is a single self-contained `index.html` — no build step, no
external assets. The Tauri shell in `src-tauri/` hosts the same UI in a
native window; it is **scaffolded but not yet compiled** (the authoring
VM has no Rust toolchain), so first build happens on Windows — see below.

## Launch now (browser harness)

From the repo root, either open the file directly:

```powershell
start apps\desktop\index.html
```

or serve it (recommended; matches the Tauri dev URL):

```powershell
cd apps\desktop
node serve.mjs
# open http://localhost:1420
```

The harness has five views: **Run** (objective composer, agent DAG with
live node states, streaming output console, latency/token stats, run
history), **Agents**, **Memory** (Project Brain notes), **Verification**
(evidence-based claim report demo), and **Settings** (endpoint, model,
mode, temperature, max tokens, thinking on/off). Settings, history and
notes persist in browser localStorage. No API keys are stored.

## Speed: why it feels fast now

Earlier runs took 48–85s per step: Qwen3's thinking mode on CPU, with
nothing shown until the full answer arrived. The harness fixes both:

- **Streaming** — tokens render as the model produces them (Ollama
  native `/api/chat` with `stream: true`), so first output appears in
  seconds.
- **Thinking off by default** (`think: false`) — toggle it in Run or
  Settings when you want deeper reasoning and accept the wait.
- **Output capped** at 256 tokens/step by default (`num_predict`),
  temperature 0.7 — adjust in Settings.

More speed tips:

- Smaller models are much faster on CPU: `ollama pull qwen3:1.7b`,
  then set the model in Settings.
- Keep the model warm: the first call after `ollama serve` includes
  model load time.
- Mock mode (Run → Mode) exercises the full UI offline, instantly.

Ollama setup: `ollama serve` with the model pulled
(`ollama pull qwen3:4b`). If the browser blocks the local call (CORS),
restart Ollama with the environment variable `OLLAMA_ORIGINS=*` set.
The sidebar provider status tells you whether Ollama is reachable and
whether the selected model is pulled.

## Native desktop shell (Tauri 2) — build on Windows

Prerequisites:

1. **Rust** (stable, MSVC toolchain) — https://rustup.rs
2. **Microsoft C++ Build Tools** (Visual Studio Build Tools, "Desktop
   development with C++" workload)
3. **WebView2 runtime** — preinstalled on current Windows 11; otherwise
   install the Evergreen runtime from Microsoft
4. **Node.js ≥ 22.6** (for the Tauri CLI and `serve.mjs`)

Then, from `apps/desktop`:

```powershell
npm install          # installs @tauri-apps/cli (dev dependency)
npm run tauri:dev    # native window, UI served from serve.mjs
npm run tauri:build  # release installer under src-tauri\target\release\bundle
```

Notes for the first build:

- `src-tauri/icons/icon.png` is a 1×1 placeholder — replace it with real
  artwork (Tauri expects at least 512×512; `tauri icon <png>` generates
  the full set) before distributing.
- Dependency versions in `src-tauri/Cargo.toml` are starting points; the
  first `cargo` build resolves and may adjust them.
- The shell is deliberately minimal: no filesystem/shell permissions in
  `src-tauri/capabilities/default.json`. Ollama is reached over HTTP from
  the page, gated by the CSP `connect-src` in `tauri.conf.json`.
- Native commands bridging the core packages (orchestrator, Project
  Brain, verification) into Rust are roadmap phase 8 work.

## Honest status

Working: harness UI, streaming local-model runs, mock mode, settings /
history / notes persistence, provider health check.
Demo/illustrative: Agents list describes the demo DAG; Verification
view uses illustrative claim data mirroring the core package logic.
Not yet: compiled native shell, cloud providers in the UI, checkpoint
resume in the UI, SQLite memory.
