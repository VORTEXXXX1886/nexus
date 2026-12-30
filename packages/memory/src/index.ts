// @nexus/memory — the Project Brain: persistent project knowledge,
// architectural decisions, and execution history.
//
// MVP store: append-only JSONL (one JSON record per line). It is
// transparent, diffable, and dependency-free. SQLite is the planned
// store for larger projects (see docs/roadmap.md) behind this same
// interface. Search is token scoring over record text — honest,
// inspectable retrieval, not embeddings.

import { appendFileSync, existsSync, readFileSync } from "node:fs";

export type RecordKind = "note" | "decision" | "execution" | "benchmark";

export interface BrainRecord {
  id: string;
  at: string; // ISO timestamp
  kind: RecordKind;
  title: string;
  body: string;
  tags?: string[];
  meta?: Record<string, unknown>;
}

let counter = 0;

export class ProjectBrain {
  #path: string;
  #records: BrainRecord[] = [];

  constructor(path: string) {
    this.#path = path;
    if (existsSync(path)) {
      const lines = readFileSync(path, "utf8").split("\n").filter(Boolean);
      this.#records = lines.map((line) => JSON.parse(line) as BrainRecord);
    }
  }

  append(
    kind: RecordKind,
    title: string,
    body: string,
    extra: { tags?: string[]; meta?: Record<string, unknown> } = {},
  ): BrainRecord {
    counter += 1;
    const record: BrainRecord = {
      id: `${Date.now().toString(36)}-${counter}`,
      at: new Date().toISOString(),
      kind,
      title,
      body,
      tags: extra.tags,
      meta: extra.meta,
    };
    appendFileSync(this.#path, JSON.stringify(record) + "\n");
    this.#records.push(record);
    return record;
  }

  recordDecision(title: string, body: string, tags?: string[]): BrainRecord {
    return this.append("decision", title, body, { tags });
  }

  recordExecution(
    title: string,
    body: string,
    meta?: Record<string, unknown>,
  ): BrainRecord {
    return this.append("execution", title, body, { meta });
  }

  all(kind?: RecordKind): BrainRecord[] {
    return kind
      ? this.#records.filter((r) => r.kind === kind)
      : [...this.#records];
  }

  /**
   * Token-scored search: each query token found in the title scores
   * 3, in tags 2, in the body 1. Returns best matches first; records
   * with no token match are excluded.
   */
  search(query: string, limit = 10): { record: BrainRecord; score: number }[] {
    const tokens = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    if (tokens.length === 0) return [];
    const scored: { record: BrainRecord; score: number }[] = [];
    for (const record of this.#records) {
      const title = record.title.toLowerCase();
      const body = record.body.toLowerCase();
      const tags = (record.tags ?? []).join(" ").toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (title.includes(token)) score += 3;
        if (tags.includes(token)) score += 2;
        if (body.includes(token)) score += 1;
      }
      if (score > 0) scored.push({ record, score });
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}
