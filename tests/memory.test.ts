import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ProjectBrain } from "../packages/memory/src/index.ts";

function brainPath(): string {
  return join(mkdtempSync(join(tmpdir(), "nexus-brain-")), "brain.jsonl");
}

test("records persist across instances (append-only JSONL)", () => {
  const path = brainPath();
  const brain = new ProjectBrain(path);
  brain.recordDecision("Use JSONL for MVP memory", "Transparent and diffable; SQLite later.", ["memory"]);
  brain.recordExecution("Baseline run", "124 cases executed.", { passed: 120 });

  const reopened = new ProjectBrain(path);
  assert.equal(reopened.all().length, 2);
  assert.equal(reopened.all("decision").length, 1);
  assert.equal(reopened.all("execution")[0].meta?.passed, 120);
});

test("search ranks title matches above body matches", () => {
  const brain = new ProjectBrain(brainPath());
  brain.append("note", "Routing design", "The router scores models by cost.");
  brain.append("note", "Weekly notes", "We discussed routing at length today.");
  brain.append("note", "Unrelated", "Nothing to see here.");
  const hits = brain.search("routing");
  assert.equal(hits.length, 2);
  assert.equal(hits[0].record.title, "Routing design");
  assert.ok(hits[0].score > hits[1].score);
});

test("empty query returns no hits", () => {
  const brain = new ProjectBrain(brainPath());
  brain.append("note", "Something", "Body");
  assert.deepEqual(brain.search("   "), []);
  assert.deepEqual(brain.search("absent"), []);
});
