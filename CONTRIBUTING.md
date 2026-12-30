# Contributing to NEXUS

Thanks for helping build an open, model-independent agentic
execution system.

## Ground rules

- **Real functionality over superficial features.** If it doesn't
  run, label it roadmap — in code, docs, and PR descriptions.
- **Measurable reliability over unsupported claims.** Performance or
  quality claims need numbers from the benchmark harness
  (`packages/evolution`) or a test.
- **Model independence.** No feature may require a single commercial
  provider. New provider support goes through the
  OpenAI-compatible client or a documented adapter.
- **Security and user control by design.** Deny by default;
  permissions are explicit; API keys come from environment
  variables and are never logged or committed.

## Development setup

Node.js >= 22.6. Zero dependencies — there is nothing to install.

```bash
node --test "tests/*.test.ts"
```

See [docs/development.md](docs/development.md) for conventions.

## Pull requests

1. Fork, branch, and make the smallest change that does the job.
2. Add or update tests in `tests/` for new behaviour.
3. Keep the full suite green; CI runs the same command.
4. Update docs if behaviour or project status changes — especially
   the README status table, which must stay honest.
5. Never include API keys, tokens, or personal data in a diff.

## Issues

Use the issue templates. For bugs, include the exact command and
your Node version. For features, say which of the five systems it
belongs to and how we would measure that it works.

## Code of conduct

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
