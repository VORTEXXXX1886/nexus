import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyCommand, claimReport } from "../packages/verification/src/index.ts";

test("verifyCommand records pass, exit code, and output hash", () => {
  const evidence = verifyCommand({
    command: process.execPath,
    args: ["-e", "console.log('ok')"],
  });
  assert.equal(evidence.passed, true);
  assert.equal(evidence.exitCode, 0);
  assert.match(evidence.stdoutSha256, /^[0-9a-f]{64}$/);
});

test("verifyCommand records failure without throwing", () => {
  const evidence = verifyCommand({
    command: process.execPath,
    args: ["-e", "process.exit(3)"],
  });
  assert.equal(evidence.passed, false);
  assert.equal(evidence.exitCode, 3);
});

test("supported claim without passing evidence is downgraded", () => {
  const report = claimReport([
    { claim: "tests pass", outcome: "supported", evidence: [] },
  ]);
  assert.equal(report.supported, 0);
  assert.equal(report.unsupported, 1);
  assert.equal(report.supportRate, 0);
});

test("a correct decline is never counted as success", () => {
  const passing = verifyCommand({ command: process.execPath, args: ["-e", ""] });
  const report = claimReport([
    { claim: "feature works", outcome: "supported", evidence: [passing] },
    { claim: "unsupported request declined", outcome: "declined" },
  ]);
  assert.equal(report.supported, 1);
  assert.equal(report.declined, 1);
  assert.equal(report.supportRate, 1); // decline excluded, not a success
});
