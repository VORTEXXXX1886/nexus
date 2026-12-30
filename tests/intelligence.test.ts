import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ProviderRegistry,
  MockProvider,
  OpenAICompatibleProvider,
  route,
  routeBest,
  PRESETS,
} from "../packages/intelligence/src/index.ts";

function registry(): ProviderRegistry {
  const r = new ProviderRegistry();
  r.register(new MockProvider());
  r.register(
    new OpenAICompatibleProvider({
      id: "cloud-x",
      kind: "cloud",
      baseUrl: "https://example.invalid/v1",
      apiKeyEnv: "CLOUD_X_KEY",
      models: [
        { id: "big", capabilities: ["chat", "code", "vision"], costPer1kTokensUsd: 0.01 },
        { id: "small", capabilities: ["chat"], costPer1kTokensUsd: 0.001 },
      ],
    }),
  );
  r.register(
    new OpenAICompatibleProvider({
      id: "local-x",
      kind: "local",
      baseUrl: "http://localhost:9999/v1",
      models: [{ id: "local-1", capabilities: ["chat", "code"], costPer1kTokensUsd: 0 }],
    }),
  );
  return r;
}

test("router filters by capability", async () => {
  const candidates = await route(registry(), { capabilities: ["vision"] });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].model.id, "big");
});

test("local-only mode excludes cloud providers", async () => {
  const candidates = await route(registry(), { mode: "local-only" });
  assert.ok(candidates.every((c) => c.provider.kind !== "cloud"));
  assert.equal(candidates[0].provider.id, "local-x"); // mock penalised
});

test("cloud-only mode excludes local providers", async () => {
  const candidates = await route(registry(), { mode: "cloud-only" });
  assert.ok(candidates.every((c) => c.provider.kind !== "local"));
});

test("cost ceiling excludes expensive models", async () => {
  const candidates = await route(registry(), {
    capabilities: ["chat"],
    maxCostPer1kTokensUsd: 0.005,
  });
  assert.ok(!candidates.some((c) => c.model.id === "big"));
});

test("routeBest throws when nothing satisfies the request", async () => {
  await assert.rejects(
    routeBest(registry(), { capabilities: ["telepathy"] }),
    /no provider\/model/,
  );
});

test("mock provider is deterministic and offline", async () => {
  const mock = new MockProvider();
  const req = { model: "mock-1", messages: [{ role: "user" as const, content: "hello" }] };
  const a = await mock.complete(req);
  const b = await mock.complete(req);
  assert.equal(a.text, b.text);
  assert.match(a.text, /hello/);
});

test("OpenAI-compatible client posts to /chat/completions with env key", async () => {
  process.env.TEST_NEXUS_KEY = "test-key-not-real";
  let seenUrl = "";
  let seenAuth = "";
  const provider = new OpenAICompatibleProvider({
    id: "fake",
    kind: "cloud",
    baseUrl: "https://example.invalid/v1/",
    apiKeyEnv: "TEST_NEXUS_KEY",
    models: [{ id: "m1", capabilities: ["chat"] }],
    fetchImpl: async (url, init) => {
      seenUrl = String(url);
      seenAuth = (init?.headers as Record<string, string>).authorization;
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: "hi there" } }],
          usage: { prompt_tokens: 3, completion_tokens: 2 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
  });
  const result = await provider.complete({
    model: "m1",
    messages: [{ role: "user", content: "hi" }],
  });
  assert.equal(seenUrl, "https://example.invalid/v1/chat/completions");
  assert.equal(seenAuth, "Bearer test-key-not-real");
  assert.equal(result.text, "hi there");
  delete process.env.TEST_NEXUS_KEY;
});

test("missing API key is a clear error, key never invented", async () => {
  delete process.env.TEST_NEXUS_MISSING;
  const provider = new OpenAICompatibleProvider({
    id: "fake",
    kind: "cloud",
    baseUrl: "https://example.invalid/v1",
    apiKeyEnv: "TEST_NEXUS_MISSING",
    models: [{ id: "m1", capabilities: ["chat"] }],
  });
  await assert.rejects(
    provider.complete({ model: "m1", messages: [{ role: "user", content: "hi" }] }),
    /TEST_NEXUS_MISSING/,
  );
});

test("presets cover cloud and local providers from the spec", () => {
  for (const name of ["openai", "anthropic", "gemini", "deepseek", "mistral", "xai", "ollama", "lm-studio"]) {
    assert.ok(PRESETS[name], `missing preset ${name}`);
  }
  assert.equal(PRESETS.ollama.kind, "local");
  assert.equal(PRESETS.openai.kind, "cloud");
});
