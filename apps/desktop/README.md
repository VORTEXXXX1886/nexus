# NEXUS Desktop Harness

**Status: working harness UI (browser) + Tauri native shell scaffold.**
The UI is a single self-contained `index.html` — no build step, no
external assets. The Tauri shell in `src-tauri/` hosts the same UI in a
native window; it is **scaffolded but not yet compiled** (the authoring
VM has no Rust toolchain), so first build happens on Windows — see below.

## Launch (exact steps, PowerShell)

```powershell
cd C:\Users\maxch\nexus
git pull
cd apps\desktop
node serve.mjs
```

Then open **http://localhost:1420** in your browser. Leave the
PowerShell window running while you use the app; Ctrl+C stops it.
You should see "What should we work on?" with the NEXUS composer.

Troubleshooting:

- **Old interface still showing?** Hard-refresh the page with
  **Ctrl+F5** (the browser cached the previous UI).
- **Page won't load at all?** Check `node serve.mjs` is still running
  and printed `NEXUS harness at http://localhost:1420`. If port 1420
  is busy, run `node serve.mjs 1421` and open http://localhost:1421.
- **No Node?** Opening the file directly also works:
  `start apps\desktop\index.html` from the repo root. (Serving is
  preferred — it matches the Tauri dev URL.)
- **Sidebar says "Ollama unreachable"?** Start Ollama (`ollama serve`,
  model pulled: `ollama pull qwen3:4b`). If it is running but the
  browser is blocked (CORS), restart Ollama with the environment
  variable `OLLAMA_ORIGINS=*` set. Or pick the **mock** model in the
  composer for an instant offline run.

## The interface

Modelled on a clean chat-harness layout:

- **Sidebar** — NEXUS wordmark, New run, Projects, and **Recents**:
  your real run history (browser localStorage), searchable, click to
  reopen any run. Provider status and your user row (settings) sit at
  the bottom.
- **Chat | Work toggle** — Chat is a single model reply; Work runs
  the research → plan → summary agent DAG, each step streaming into
  the thread with its latency.
- **Composer** — objective input with approval mode
  (**Approve for me** runs immediately; **Ask me** confirms before
  each run) and the **model + reasoning effort** selector:
  `qwen3:4b`, `qwen3:1.7b`, `llama3.1`, or offline `mock`, at
  Low / Medium / High / Extra High effort.
- **Choose project / Files / Plugins** pills — project selection is
  live for the nexus repo; Files and Plugins are honestly labelled
  roadmap.

Settings (model, effort, approval mode, endpoint) persist in
localStorage. No API keys are stored. Edit the endpoint via the
settings popover (click your name in the sidebar).

## Reasoning effort and speed

Effort maps to real Ollama parameters:

| Effort     | Thinking | Max tokens/step |
|------------|----------|-----------------|
| Low        | off      | 128             |
| Medium     | off      | 256             |
| High       | on       | 512             |
| Extra High | on       | 1024            |

Earlier runs took 48–242s per step: Qwen3 thinking mode on CPU, with
nothing shown until the full answer arrived. The harness streams
tokens live (Ollama native `/api/chat`, `stream: true`) and defaults
to Medium (thinking off), so first output appears in seconds. More
speed: `qwen3:1.7b` is much faster on CPU; the first call after
`ollama serve` includes model load time.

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

Working: chat/work harness UI, streaming local-model runs, model +
effort selection, approval modes, run history, provider health check,
mock mode.
Roadmap (labelled in the UI): Files attachments, Plugins/MCP, voice
input, sharing, multi-project workspaces, compiled native shell,
cloud providers in the UI, checkpoint resume in the UI.
