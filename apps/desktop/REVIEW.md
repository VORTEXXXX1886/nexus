# NEXUS Harness Review

Assessment of the desktop harness after the local-application build.
Scores are out of 10 per area, judged against a working local agent
harness, not against the roadmap.

## Scores

| Area | Score | Basis |
| --- | --- | --- |
| Interface | 8 | Clean sidebar/composer layout, right-side panels for files, plugins, skills, project, git, and log. Every control is wired. No keyboard shortcuts beyond Enter to send; no multi-tab or split view. |
| Agent capability | 6 | Real tool loop (list, read, write, search, command, git) with results fed back to the model, 8-step cap, streamed replies. Tool protocol is text-based JSON lines, so weaker local models will sometimes malform calls; no parallel tool calls, no diff preview before writes, no context compaction. |
| Local tools | 8 | Workspace picker with folder browsing, file tree, read, edit, create, content search, command execution with timeout and capped output, git status and diff summary. No file delete or rename, no terminal streaming, search is linear scan. |
| Plugins and skills | 6 | Manifests load from the repo extensions folder and workspace `.nexus/plugins` / `.nexus/skills`; enable/disable persists; plugin commands run; skill prompt templates apply to the composer. No MCP client yet, no plugin sandbox beyond approval gating, no install flow. |
| Speed | 7 | Streaming with thinking off by default at Low/Medium effort; first token typically in seconds on a local 4B model. Generation speed is bounded by the local model and hardware; no response caching. |
| Reliability | 7 | 28/28 tests pass, including server sandbox, approval, command, plugin, and skill tests. Error states are explicit. Not yet exercised: long sessions, very large workspaces, Windows path edge cases beyond the picker, Tauri build. |
| Security | 7 | Binds 127.0.0.1 only, workspace path confinement with traversal refused and tested, approval enforced in the interface and at the server, output caps, no stored keys. Limits: folder browsing lists directory names outside the workspace for the picker; commands run with the user's full shell privileges once approved; no authentication token, so any local process could call the API while it runs. |

**Overall: 7/10.** A working local harness with real file, command,
plugin, and skill capability. The main gaps are agent robustness
with small models, MCP support, and the uncompiled native shell.

## Fixed during this build

- One-command launch (`node launch.mjs`, `start.bat`, `npm run app`)
  starts the server and opens the browser.
- Removed slogans and emoji from the interface and app README;
  icons are inline SVG, labels are plain.
- Replaced roadmap toasts with working panels: Files, Plugins,
  Skills, Choose project, Git, action log.
- Work mode now uses real local tools instead of fixed
  research/plan/summary prompts.
- Attachments (workspace file or computer file), voice input where
  the browser supports it, run delete, history search.
- Approval mode now gates file writes, commands, and plugin runs
  at the server, not only in the interface.
- Agent system prompt construction bug found in self-review and
  fixed before commit.

## Remaining fixes, prioritised

1. Compile and test the Tauri native shell on Windows; replace the
   placeholder icon; bundle the server or move its API into the
   native layer.
2. Structured tool calling where the provider supports it, with
   repair/retry for malformed tool JSON from small models.
3. Write preview: show a diff and require approval per edit in
   Ask me mode; add file delete and rename with the same gating.
4. MCP client for external tool servers; plugin permission
   enforcement (filesystem/network/shell scopes from manifests).
5. Local API token so other local processes cannot call the
   harness server while it runs.
6. Indexed file search for large workspaces; streaming command
   output; terminal panel.
7. Context management for long runs: summarise older tool results,
   show token usage.
8. Keyboard shortcuts, command palette, and saved workspaces list.
