import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  runBenchmark,
  compareStrategies,
  recordRun,
  loadHistory,
  improvementDelta,
} from "../packages/evolution/src/index.ts";

const suite = [
  { id: "t1", input: "2+2", expected: "4" },
  { id: "t2", input: "capital of France", expected: "Paris" },
  { id: "t3", input: "boil point C", expected: "100" },
];

test("benchmark scores strategies and ranks them", async () => {
  const run = await runBenchmark("smoke", suite, [
    { name: "perfect", run: (t) => t.expected },
    { name: "half", run: (t) => (t.id === "t3" ? "0" : t.expected) },
    { name: "broken", run: () => { throw new Error("down"); } },
  ]);
  const ranked = compareStrategies(run);
  assert.equal(ranked[0].strategy, "perfect");
  assert.equal(ranked[0].meanScore, 1);
  assert.equal(ranked[1].strategy, "half");
  assert.ok(Math.abs(ranked[1].meanScore - 2 / 3) < 1e-9);
  assert.equal(ranked[2].meanScore, 0);
  assert.deepEqual(ranked[2].failures, ["t1", "t2", "t3"]);
});

test("history persists and improvement is measured, not asserted", async () => {
  const path = join(mkdtempSync(join(tmpdir(), "nexus-bench-")), "history.jsonl");
  const before = await runBenchmark("smoke", suite, [
    { name: "s", run: () => "wrong" },
  ]);
  const after = await runBenchmark("smoke", suite, [
    { name: "s", run: (t) => t.expected },
  ]);
  recordRun(path, before);
  recordRun(path, after);
  const history = loadHistory(path);
  assert.equal(history.length, 2);
  assert.equal(improvementDelta(history[0], history[1], "s"), 1);
  assert.equal(improvementDelta(history[0], history[1], "ghost"), null);
});
