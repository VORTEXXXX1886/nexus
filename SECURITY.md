# Security Policy

## Reporting a vulnerability

Please report security issues privately, not in a public issue.
Use GitHub's private vulnerability reporting on this repository
(Security tab → "Report a vulnerability") once the repository is
published. Include reproduction steps and impact. We aim to
acknowledge within 7 days.

## API keys and secrets

- Keys are read from environment variables at call time
  (e.g. `OPENAI_API_KEY`). They are never written to config files,
  checkpoints, the Project Brain, or logs by NEXUS code.
- Provider error handling deliberately reports HTTP status only,
  because error bodies can echo request details.
- Never commit a `.env` file or a real key. `.gitignore` excludes
  `.env*`; rotate any key that is ever exposed.

## Permissions model

NEXUS is local-first and deny-by-default:

- **Routing modes** (`local-only`, `cloud-only`, `hybrid`) let the
  user forbid cloud calls entirely; in `local-only` mode no prompt
  leaves the machine.
- **Extensions/skills** declare requested permissions in their
  manifest (`filesystem`, `network`, `shell`); nothing is granted
  until the user approves. The loader and sandbox enforcement are
  roadmap phase 7 — until they land, treat third-party skills as
  untrusted code and review them before running.
- **Verification** runs commands the user or a task spec names.
  Review task specs from untrusted sources before executing them,
  exactly as you would a shell script.

## Supported versions

Only the latest release receives security fixes while the project
is pre-1.0.
