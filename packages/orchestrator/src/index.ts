// @nexus/orchestrator — agent definitions, task DAG validation,
// parallel execution with a concurrency limit, checkpoint/resume,
// and an execution event log. Zero dependencies.

import { readFileSync, writeFileSync, existsSync } from "node:fs";

export interface AgentDefinition {
  id: string;
  role: string;
  capabilities: string[];
  systemPrompt?: string;
}

export class AgentRegistry {
  #agents = new Map<string, AgentDefinition>();

  define(agent: AgentDefinition): this {
    if (this.#agents.has(agent.id)) {
      throw new Error(`duplicate agent id: ${agent.id}`);
    }
    this.#agents.set(agent.id, agent);
    return this;
  }

  get(id: string): AgentDefinition | undefined {
    return this.#agents.get(id);
  }

  list(): AgentDefinition[] {
    return [...this.#agents.values()];
  }
}

export interface TaskContext {
  results: ReadonlyMap<string, unknown>; // results of completed tasks
}

export interface Task {
  id: string;
  deps?: string[]; // task ids that must complete first
  agentId?: string;
  run: (ctx: TaskContext) => Promise<unknown> | unknown;
}

export interface ExecutionEvent {
  at: string; // ISO timestamp
  type: "started" | "completed" | "failed" | "skipped-checkpoint";
  taskId: string;
  detail?: string;
}

export interface Checkpoint {
  version: 1;
  completed: Record<string, unknown>;
  events: ExecutionEvent[];
}

/**
 * Validate a task DAG. Refuses duplicate ids, unknown dependencies,
 * and cycles — invalid plans are rejected, never silently repaired.
 */
export function validateDag(tasks: Task[]): void {
  const ids = new Set<string>();
  for (const task of tasks) {
    if (ids.has(task.id)) throw new Error(`duplicate task id: ${task.id}`);
    ids.add(task.id);
  }
  for (const task of tasks) {
    for (const dep of task.deps ?? []) {
      if (!ids.has(dep)) {
        throw new Error(`task ${task.id} depends on unknown task ${dep}`);
      }
      if (dep === task.id) throw new Error(`task ${task.id} depends on itself`);
    }
  }
  // Cycle detection via DFS colouring.
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const state = new Map<string, "visiting" | "done">();
  const visit = (id: string, path: string[]): void => {
    const s = state.get(id);
    if (s === "done") return;
    if (s === "visiting") {
      throw new Error(`dependency cycle: ${[...path, id].join(" -> ")}`);
    }
    state.set(id, "visiting");
    for (const dep of byId.get(id)?.deps ?? []) visit(dep, [...path, id]);
    state.set(id, "done");
  };
  for (const task of tasks) visit(task.id, []);
}

export interface ExecuteOptions {
  concurrency?: number; // default 4
  checkpointPath?: string; // JSON file; completed tasks are skipped on resume
  onEvent?: (event: ExecutionEvent) => void;
}

export interface ExecuteResult {
  results: Map<string, unknown>;
  events: ExecutionEvent[];
}

/**
 * Execute tasks in dependency order, running independent tasks in
 * parallel up to the concurrency limit. If a checkpoint file exists,
 * tasks recorded there are not re-run (their stored results are
 * reused) — this is the interrupted-task recovery mechanism. The
 * checkpoint is rewritten after every task completion, so a crash
 * loses at most the in-flight tasks. Task results stored in the
 * checkpoint must be JSON-serialisable.
 */
export async function executeDag(
  tasks: Task[],
  options: ExecuteOptions = {},
): Promise<ExecuteResult> {
  validateDag(tasks);
  const concurrency = Math.max(1, options.concurrency ?? 4);
  const events: ExecutionEvent[] = [];
  const results = new Map<string, unknown>();

  const emit = (type: ExecutionEvent["type"], taskId: string, detail?: string) => {
    const event: ExecutionEvent = { at: new Date().toISOString(), type, taskId, detail };
    events.push(event);
    options.onEvent?.(event);
  };

  const saveCheckpoint = () => {
    if (!options.checkpointPath) return;
    const checkpoint: Checkpoint = {
      version: 1,
      completed: Object.fromEntries(results),
      events,
    };
    writeFileSync(options.checkpointPath, JSON.stringify(checkpoint, null, 2));
  };

  if (options.checkpointPath && existsSync(options.checkpointPath)) {
    const raw = JSON.parse(
      readFileSync(options.checkpointPath, "utf8"),
    ) as Checkpoint;
    if (raw.version !== 1) throw new Error("unsupported checkpoint version");
    for (const [id, value] of Object.entries(raw.completed)) {
      results.set(id, value);
      emit("skipped-checkpoint", id);
    }
  }

  const pending = new Map(
    tasks.filter((t) => !results.has(t.id)).map((t) => [t.id, t]),
  );
  const running = new Map<string, Promise<void>>();
  let failure: Error | undefined;

  const ready = (task: Task) =>
    (task.deps ?? []).every((dep) => results.has(dep));

  while ((pending.size > 0 || running.size > 0) && !failure) {
    for (const task of [...pending.values()]) {
      if (running.size >= concurrency) break;
      if (!ready(task)) continue;
      pending.delete(task.id);
      emit("started", task.id);
      const promise = (async () => {
        try {
          const value = await task.run({ results });
          results.set(task.id, value);
          emit("completed", task.id);
          saveCheckpoint();
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          emit("failed", task.id, message);
          failure = err instanceof Error ? err : new Error(message);
        } finally {
          running.delete(task.id);
        }
      })();
      running.set(task.id, promise);
    }
    if (running.size === 0) {
      if (pending.size > 0 && !failure) {
        // Unreachable after validateDag unless deps failed; be explicit.
        throw new Error("no runnable tasks but work remains (dependency failure?)");
      }
      break;
    }
    await Promise.race(running.values());
  }
  if (failure) {
    await Promise.allSettled(running.values());
    saveCheckpoint();
    throw failure;
  }
  saveCheckpoint();
  return { results, events };
}
