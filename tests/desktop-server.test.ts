import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-ignore plain JS module
import { createHarnessServer, resolveWithin } from "../apps/desktop/server.mjs";

const ws = mkdtempSync(join(tmpdir(), "nexus-ws-"));
writeFileSync(join(ws, "README.md"), "# Test workspace\nhello nexus\n");
mkdirSync(join(ws, ".nexus", "plugins", "echo-plugin"), { recursive: true });
writeFileSync(
  join(ws, ".nexus", "plugins", "echo-plugin", "plugin.json"),
  JSON.stringify({ name: "echo-plugin", version: "1.0.0", description: "Echo test",
                   capabilities: ["echo"], command: "node -e \"console.log('plugin ran')\"" }),
);
mkdirSync(join(ws, ".nexus", "skills", "review-skill"), { recursive: true });
writeFileSync(
  join(ws, ".nexus", "skills", "review-skill", "skill.json"),
  JSON.stringify({ name: "review-skill", version: "1.0.0", description: "Review code",
                   capabilities: ["review"], prompt: "Review this code carefully: " }),
);

let server: any, base: string;
before(async () => {
  const made = createHarnessServer({ workspace: ws });
  server = made.server;
  await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function api(path: string, options?: any) {
  const res = await fetch(base + path, options);
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
const post = (path: string, body: any) => api(path, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
});

test("sandbox refuses path traversal", () => {
  assert.throws(() => resolveWithin(ws, "../outside.txt"), /escapes workspace/);
  assert.throws(() => resolveWithin(ws, "a/../../outside.txt"), /escapes workspace/);
  assert.equal(resolveWithin(ws, "README.md"), join(ws, "README.md"));
});

test("health, tree, read, search", async () => {
  assert.equal((await api("/api/health")).body.ok, true);
  const tree = await api("/api/files/tree?path=.");
  assert.ok(tree.body.entries.some((e: any) => e.name === "README.md"));
  const read = await api("/api/files/read?path=README.md");
  assert.match(read.body.content, /hello nexus/);
  const escape = await api("/api/files/read?path=" + encodeURIComponent("../secret.txt"));
  assert.equal(escape.status, 403);
  const search = await api("/api/files/search?q=hello");
  assert.ok(search.body.hits.some((h: any) => h.path === "README.md"));
});

test("write requires approval, then succeeds", async () => {
  const denied = await post("/api/files/write", { path: "notes.txt", content: "x" });
  assert.equal(denied.status, 403);
  const ok = await post("/api/files/write", { path: "notes.txt", content: "written", approval: "approved" });
  assert.equal(ok.status, 200);
  const read = await api("/api/files/read?path=notes.txt");
  assert.equal(read.body.content, "written");
});

test("command requires approval and captures output", async () => {
  const denied = await post("/api/command", { command: "node -e \"console.log(1)\"" });
  assert.equal(denied.status, 403);
  const ok = await post("/api/command", { command: "node -e \"console.log(42)\"", approval: "auto" });
  assert.equal(ok.body.exitCode, 0);
  assert.match(ok.body.stdout, /42/);
});

test("plugins list, toggle, run; skills list", async () => {
  const plugins = await api("/api/plugins");
  const echo = plugins.body.plugins.find((p: any) => p.id === "echo-plugin");
  assert.ok(echo && echo.enabled);
  const run = await post("/api/plugins/run", { id: "echo-plugin", approval: "auto" });
  assert.match(run.body.stdout, /plugin ran/);
  await post("/api/plugins/toggle", { id: "echo-plugin", enabled: false, approval: "auto" });
  const blocked = await post("/api/plugins/run", { id: "echo-plugin", approval: "auto" });
  assert.equal(blocked.status, 403);
  const skills = await api("/api/skills");
  assert.ok(skills.body.skills.some((s: any) => s.id === "review-skill" && s.prompt));
});
