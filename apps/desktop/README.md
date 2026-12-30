# NEXUS Desktop Harness

Local application: a zero-dependency Node server plus a browser
interface. The server binds 127.0.0.1 only. A Tauri native shell
scaffold is in `src-tauri/`; it has not been compiled yet (no Rust
toolchain on the authoring machine), so the first native build
happens on Windows. See REVIEW.md for the current assessment.

## Launch

One command starts the server and opens the browser:

```powershell
cd C:\Users\maxch\nexus
git pull
node apps\desktop\launch.mjs
```

Alternatives: double-click `apps\desktop\start.bat`, or run
`npm run app` from the repo root, or `npm start` in `apps\desktop`.
To open a specific workspace folder:
`node apps\desktop\launch.mjs C:\path\to\folder`.
Ctrl+C in the terminal stops the server. If the browser shows an
old interface, hard-refresh with Ctrl+F5.

Requirements: Node 22.6 or later. For a real model, Ollama running
locally (`ollama serve`, model pulled, for example
`ollama pull qwen3:4b`). If the interface reports Ollama
unreachable while it is running, restart Ollama with
`OLLAMA_ORIGINS=*` set. The mock model works offline with no
server.

## What it does

- Chat mode: single model reply, streamed.
- Work mode: agent loop (maximum 8 steps). The model can call
  local tools: list files, read file, write file, search files,
  run command, git status. Each tool call and result is shown in
  the thread.
- Workspace: choose any local folder (Choose project). File tree,
  file read and edit, new file and folder, content search.
- Plugins: manifests from `extensions/` in this repo and
  `.nexus/plugins/` in the workspace. Enable, disable, and run a
  plugin's declared command.
- Skills: manifests from `extensions/` and `.nexus/skills/` in
  the workspace. Apply a skill's prompt template to the composer.
- Attachments: attach a workspace file or a file from the
  computer; its text is included with the objective.
- Voice input where the browser supports speech recognition.
- Run history with search, reopen, and delete. Action log of
  file, command, and plugin activity for the session.
- Model and reasoning effort selector. Effort controls thinking
  mode and output length on Ollama.

## Safety model

- Server listens on 127.0.0.1 only; nothing is exposed to the
  network.
- All file and command operations are confined to the selected
  workspace folder. Paths that escape it are refused.
- Approval mode: "Approve for me" executes file writes, commands,
  and plugin runs directly. "Ask me" requires confirmation for
  each one, in the interface and at the server.
- Commands run with a timeout and capped output. No API keys are
  stored by the app.

## Native shell (Tauri)

Prerequisites on Windows: Rust (MSVC toolchain), Microsoft C++
Build Tools, WebView2 runtime, Node 22.6 or later.

```powershell
cd C:\Users\maxch\nexus\apps\desktop
npm install
npm run tauri:dev
npm run tauri:build
```

The placeholder icon in `src-tauri/icons/` must be replaced
before distributing a build.
