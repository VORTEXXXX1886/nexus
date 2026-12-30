# NEXUS Desktop (demo) + shell roadmap

**Status: working browser demo; native shell is roadmap phase 8**
(see [docs/roadmap.md](../../docs/roadmap.md)).

`index.html` is a self-contained working demo of the NEXUS core flow —
objective → research → plan → summary task DAG — against either the
offline mock provider or a local Ollama model via its
OpenAI-compatible endpoint. No build step, no dependencies.

Launch it:

```powershell
# from the repo root, either open the file directly:
start apps\desktop\index.html
# or serve it:
npx --yes serve apps/desktop
```

For Ollama mode: `ollama serve` with the model pulled
(`ollama pull qwen3:4b`). If the browser blocks the local call,
restart Ollama with `OLLAMA_ORIGINS=*` set.

Planned native shell: Tauri 2 + React + TypeScript over the NEXUS
core, local-first, configurable permissions, live view of agent
execution, checkpoints, and verification evidence.
