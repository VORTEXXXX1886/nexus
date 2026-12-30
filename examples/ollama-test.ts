// Real local-model test: routes to Ollama in local-only mode and runs a
// small agent DAG where each task calls the model. Requires Ollama running
// locally (ollama serve) with the model pulled (ollama pull llama3.1).
// Run from the repo root:  node examples/ollama-test.ts [model]
import { ProviderRegistry, presetProvider, routeBest } from "../packages/intelligence/src/index.ts";
import { executeDag } from "../packages/orchestrator/src/index.ts";

const model = process.argv[2] ?? "llama3.1";
const registry = new ProviderRegistry();
const ollama = presetProvider("ollama");
registry.register(ollama);

const best = await routeBest(registry, { mode: "local-only", capabilities: ["chat"] });
console.log(`Router picked: ${best.provider.id}/${best.model.id} (score ${best.score})`);
console.log(`Reasons: ${best.reasons.join("; ")}`);

async function ask(prompt: string): Promise<string> {
  const started = Date.now();
  const result = await ollama.complete({
    model,
    messages: [{ role: "user", content: prompt }],
  });
  console.log(`  [${Date.now() - started} ms] ${result.text.trim().slice(0, 200)}`);
  return result.text;
}

const { results } = await executeDag(
  [
    { id: "research", run: () => ask("In one sentence: what is multi-agent orchestration?") },
    {
      id: "plan",
      deps: ["research"],
      run: (ctx) => ask(`Given this: "${ctx.results.get("research")}" — name one risk, one sentence.`),
    },
    { id: "summary", deps: ["plan"], run: () => ask("In one sentence: why verify agent claims against evidence?") },
  ],
  { concurrency: 1 },
);
console.log(`\nDAG complete: ${[...results.keys()].join(" -> ")}`);
console.log("NEXUS + Ollama local test: PASS");
