import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  AgentRegistry,
  validateDag,
  executeDag,
} from "../packages/orchestrator/src/index.ts";

test("agent registry refuses duplicates", () => {
  const agents = new AgentRegistry();
  agents.define({ id: "coder", role: "coding", capabilities: ["code"] });
  assert.throws(
    () => agents.define({ id: "coder", role: "again", capabilities: [] }),
    /duplicate agent/,
  );
  assert.equal(agents.list().length, 1);
});

test("DAG validation refuses cycles, unknown deps, duplicates", () => {
  assert.throws(
    () =>
      validateDag([
        { id: "a", deps: ["b"], run: () => 1 },
        { id: "b", deps: ["a"], run: () => 2 },
      ]),
    /cycle/,
  );
  assert.throws(
    () => validateDag([{ id: "a", deps: ["ghost"], run: () => 1 }]),
    /unknown task/,
  );
  assert.throws(
    () =>
      validateDag([
        { id: "a", run: () => 1 },
        { id: "a", run: () => 2 },
      ]),
    /duplicate task/,
  );
});

test("parallel execution respects dependencies and concurrency", async () => {
  let active = 0;
  let peak = 0;
  const order: string[] = [];
  const make = (id: string, deps: string[] = []) => ({
    id,
    deps,
    run: async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 20));
      active -= 1;
      order.push(id);
      return id.toUpperCase();
    },
  });
  const { results, events } = await executeDag(
    [make("a"), make("b"), make("c"), make("d", ["a", "b", "c"])],
    { concurrency: 2 },
  );
  assert.equal(results.get("d"), "D");
  assert.ok(peak <= 2, `peak concurrency ${peak} exceeded limit 2`);
  assert.equal(order[order.length - 1], "d");
  assert.equal(events.filter((e) => e.type === "completed").length, 4);
});

test("checkpoint resume skips completed tasks", async () => {
  const dir = mkdtempSync(join(tmpdir(), "nexus-test-"));
  const checkpointPath = join(dir, "checkpoint.json");
  let runs = 0;
  const tasks = [
    { id: "one", run: () => { runs += 1; return 1; } },
    { id: "two", deps: ["one"], run: () => { runs += 1; return 2; } },
  ];
  const first = await executeDag(tasks, { checkpointPath });
  assert.equal(first.results.get("two"), 2);
  assert.equal(runs, 2);

  const second = await executeDag(tasks, { checkpointPath });
  assert.equal(runs, 2, "completed tasks must not re-run on resume");
  assert.equal(second.results.get("one"), 1);
  assert.equal(
    second.events.filter((e) => e.type === "skipped-checkpoint").length,
    2,
  );
});

test("a failing task fails the run and is recorded", async () => {
  const events: string[] = [];
  await assert.rejects(
    executeDag(
      [{ id: "boom", run: () => { throw new Error("kaput"); } }],
      { onEvent: (e) => events.push(`${e.type}:${e.taskId}`) },
    ),
    /kaput/,
  );
  assert.ok(events.includes("failed:boom"));
});
