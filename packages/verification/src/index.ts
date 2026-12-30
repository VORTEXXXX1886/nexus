// @nexus/verification — evidence-based verification. A claim is
// only as good as the evidence recorded for it: commands are run,
// exit codes and output hashes are captured, and a correct decline
// ("unsupported") is never counted as a success.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

export interface CommandSpec {
  command: string;
  args?: string[];
  cwd?: string;
  timeoutMs?: number;
}

export interface CommandEvidence {
  command: string;
  args: string[];
  exitCode: number | null;
  passed: boolean;
  stdoutSha256: string;
  stderrSha256: string;
  durationMs: number;
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/** Run a command and capture evidence. Never throws on non-zero exit. */
export function verifyCommand(spec: CommandSpec): CommandEvidence {
  const started = Date.now();
  const result = spawnSync(spec.command, spec.args ?? [], {
    cwd: spec.cwd,
    timeout: spec.timeoutMs ?? 60_000,
    encoding: "utf8",
  });
  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  return {
    command: spec.command,
    args: spec.args ?? [],
    exitCode: result.status,
    passed: result.status === 0,
    stdoutSha256: sha256(stdout),
    stderrSha256: sha256(stderr),
    durationMs: Date.now() - started,
  };
}

export type ClaimOutcome = "supported" | "unsupported" | "declined";

export interface Claim {
  claim: string;
  outcome: ClaimOutcome;
  evidence?: CommandEvidence[];
}

export interface ClaimReport {
  total: number;
  supported: number;
  unsupported: number;
  declined: number;
  /** supported / (supported + unsupported); declines excluded, never success. */
  supportRate: number | null;
  lines: string[];
}

/**
 * Build a claim-vs-evidence report. A claim marked "supported" but
 * carrying no passing evidence is downgraded to unsupported — the
 * report trusts evidence, not labels.
 */
export function claimReport(claims: Claim[]): ClaimReport {
  const lines: string[] = [];
  let supported = 0;
  let unsupported = 0;
  let declined = 0;
  for (const claim of claims) {
    if (claim.outcome === "declined") {
      declined += 1;
      lines.push(`DECLINED (not a success): ${claim.claim}`);
      continue;
    }
    const hasPassingEvidence = (claim.evidence ?? []).some((e) => e.passed);
    if (claim.outcome === "supported" && hasPassingEvidence) {
      supported += 1;
      lines.push(`SUPPORTED: ${claim.claim}`);
    } else {
      unsupported += 1;
      lines.push(
        claim.outcome === "supported"
          ? `UNSUPPORTED (no passing evidence): ${claim.claim}`
          : `UNSUPPORTED: ${claim.claim}`,
      );
    }
  }
  const judged = supported + unsupported;
  return {
    total: claims.length,
    supported,
    unsupported,
    declined,
    supportRate: judged === 0 ? null : supported / judged,
    lines,
  };
}
