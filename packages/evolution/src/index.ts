// @nexus/evolution — benchmarking and measurable feedback. Run the
// same task suite against competing strategies/providers, score the
// results, keep the history. Improvement claims require numbers
// from this harness, not impressions.

import { appendFileSync, existsSync, readFileSync } from "node:fs";

export interface BenchmarkTask {
  id: string;
  input: string;
  expected: string;
  /** Optional custom scorer; default is trimmed exact match. */
  score?: (actual: string, expected: string) => number; // 0..1
}

export interface Strategy {
  name: string;
  run: (task: BenchmarkTask) => Promise<string> | string;
}

export interface StrategyResult {
  strategy: string;
  scores: Record<string, number>;
  meanScore: number;
  failures: string[]; // task ids scoring 0
}

export interface BenchmarkRun {
  at: string;
  suite: string;
  results: StrategyResult[];
}

export async function runBenchmark(
  suiteName: string,
  tasks: BenchmarkTask[],
  strategies: Strategy[],
): Promise<BenchmarkRun> {
  const results: StrategyResult[] = [];
  for (const strategy of strategies) {
    const scores: Record<string, number> = {};
    const failures: string[] = [];
    for (const task of tasks) {
      let score = 0;
      try {
        const actual = await strategy.run(task);
        score = task.score
          ? task.score(actual, task.expected)
          : actual.trim() === task.expected.trim()
            ? 1
            : 0;
      } catch {
        score = 0; // an error is a measured failure, not a skip
      }
      scores[task.id] = score;
      if (score === 0) failures.push(task.id);
    }
    const values = Object.values(scores);
    const meanScore =
      values.length === 0
        ? 0
        : values.reduce((a, b) => a + b, 0) / values.length;
    results.push({ strategy: strategy.name, scores, meanScore, failures });
  }
  return { at: new Date().toISOString(), suite: suiteName, results };
}

/** Rank strategies by mean score, best first. */
export function compareStrategies(run: BenchmarkRun): StrategyResult[] {
  return [...run.results].sort((a, b) => b.meanScore - a.meanScore);
}

/** Append a run to a JSONL history file (created if absent). */
export function recordRun(historyPath: string, run: BenchmarkRun): void {
  appendFileSync(historyPath, JSON.stringify(run) + "\n");
}

export function loadHistory(historyPath: string): BenchmarkRun[] {
  if (!existsSync(historyPath)) return [];
  return readFileSync(historyPath, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as BenchmarkRun);
}

/**
 * Did a strategy improve between two runs of the same suite?
 * Returns the mean-score delta, or null if either run lacks it.
 */
export function improvementDelta(
  before: BenchmarkRun,
  after: BenchmarkRun,
  strategyName: string,
): number | null {
  const a = before.results.find((r) => r.strategy === strategyName);
  const b = after.results.find((r) => r.strategy === strategyName);
  if (!a || !b) return null;
  return b.meanScore - a.meanScore;
}
