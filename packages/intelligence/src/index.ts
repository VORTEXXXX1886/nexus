// @nexus/intelligence — provider registry, model routing, and an
// OpenAI-compatible HTTP client. Zero dependencies; Node >= 22.6
// (native type stripping) or any TypeScript toolchain.
//
// Security: API keys are read from environment variables at call time
// and are never stored on provider objects, logged, or returned.

export type ProviderKind = "cloud" | "local" | "mock";
export type RoutingMode = "local-only" | "cloud-only" | "hybrid";

export interface ModelInfo {
  id: string;
  capabilities: string[]; // e.g. ["chat", "code", "tools", "vision"]
  costPer1kTokensUsd?: number; // undefined = unknown / not billed per token
  contextWindow?: number;
}

export interface CompletionRequest {
  model: string;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  temperature?: number;
  maxTokens?: number;
}

export interface CompletionResult {
  providerId: string;
  model: string;
  text: string;
  usage?: { promptTokens?: number; completionTokens?: number };
}

export interface Provider {
  id: string;
  kind: ProviderKind;
  models: ModelInfo[];
  available?: () => boolean | Promise<boolean>;
  complete(req: CompletionRequest): Promise<CompletionResult>;
}

export class ProviderRegistry {
  #providers = new Map<string, Provider>();

  register(provider: Provider): this {
    if (this.#providers.has(provider.id)) {
      throw new Error(`duplicate provider id: ${provider.id}`);
    }
    this.#providers.set(provider.id, provider);
    return this;
  }

  get(id: string): Provider | undefined {
    return this.#providers.get(id);
  }

  list(): Provider[] {
    return [...this.#providers.values()];
  }
}

export interface RouteRequest {
  capabilities?: string[]; // all must be present on the model
  mode?: RoutingMode; // default "hybrid"
  maxCostPer1kTokensUsd?: number;
  preferLocal?: boolean; // tie-break bonus for local providers
}

export interface RouteCandidate {
  provider: Provider;
  model: ModelInfo;
  score: number;
  reasons: string[];
}

/**
 * Score every (provider, model) pair against the request.
 * Hard filters: routing mode, required capabilities, cost ceiling,
 * provider availability. Score rewards capability coverage and low
 * cost; it is a transparent heuristic, not a quality claim.
 */
export async function route(
  registry: ProviderRegistry,
  req: RouteRequest = {},
): Promise<RouteCandidate[]> {
  const mode = req.mode ?? "hybrid";
  const needed = req.capabilities ?? ["chat"];
  const candidates: RouteCandidate[] = [];

  for (const provider of registry.list()) {
    if (mode === "local-only" && provider.kind === "cloud") continue;
    if (mode === "cloud-only" && provider.kind === "local") continue;
    if (provider.available && !(await provider.available())) continue;

    for (const model of provider.models) {
      const missing = needed.filter((c) => !model.capabilities.includes(c));
      if (missing.length > 0) continue;
      const cost = model.costPer1kTokensUsd;
      if (
        req.maxCostPer1kTokensUsd !== undefined &&
        cost !== undefined &&
        cost > req.maxCostPer1kTokensUsd
      ) {
        continue;
      }
      const reasons: string[] = [];
      let score = 100;
      // Extra capabilities beyond the requirement are a small plus.
      const extra = model.capabilities.length - needed.length;
      score += Math.min(extra, 5) * 2;
      if (extra > 0) reasons.push(`+${Math.min(extra, 5) * 2} extra capabilities`);
      // Cheaper is better; local/mock models with no token cost score best.
      if (cost === undefined || cost === 0) {
        score += 20;
        reasons.push("+20 no per-token cost");
      } else {
        const penalty = Math.min(40, Math.round(cost * 1000));
        score -= penalty;
        reasons.push(`-${penalty} cost $${cost}/1k tokens`);
      }
      if (req.preferLocal && provider.kind === "local") {
        score += 15;
        reasons.push("+15 local preference");
      }
      if (provider.kind === "mock") {
        score -= 50; // mock is a fallback for tests/offline, never preferred
        reasons.push("-50 mock provider");
      }
      candidates.push({ provider, model, score, reasons });
    }
  }
  return candidates.sort((a, b) => b.score - a.score);
}

export async function routeBest(
  registry: ProviderRegistry,
  req: RouteRequest = {},
): Promise<RouteCandidate> {
  const candidates = await route(registry, req);
  if (candidates.length === 0) {
    throw new Error(
      `no provider/model satisfies route request: ${JSON.stringify(req)}`,
    );
  }
  return candidates[0];
}

/** Deterministic offline provider for tests and demos. No network. */
export class MockProvider implements Provider {
  id = "mock";
  kind: ProviderKind = "mock";
  models: ModelInfo[] = [
    { id: "mock-1", capabilities: ["chat", "code", "tools"], costPer1kTokensUsd: 0 },
  ];

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const last = [...req.messages].reverse().find((m) => m.role === "user");
    const prompt = last ? last.content : "";
    return {
      providerId: this.id,
      model: req.model,
      text: `[mock:${req.model}] ${prompt}`,
      usage: { promptTokens: prompt.length, completionTokens: prompt.length },
    };
  }
}

export interface OpenAICompatibleConfig {
  id: string;
  kind: ProviderKind;
  baseUrl: string; // e.g. https://api.openai.com/v1
  apiKeyEnv?: string; // env var NAME holding the key; omit for local servers
  models: ModelInfo[];
  fetchImpl?: typeof fetch; // injectable for tests
}

/**
 * Client for any OpenAI-compatible /chat/completions endpoint:
 * OpenAI, DeepSeek, Mistral, xAI, Gemini's compatibility endpoint,
 * Anthropic's compatibility endpoint, Ollama, LM Studio, and custom
 * servers. The key is read from the named environment variable at
 * call time and never logged or stored.
 */
export class OpenAICompatibleProvider implements Provider {
  id: string;
  kind: ProviderKind;
  models: ModelInfo[];
  #baseUrl: string;
  #apiKeyEnv?: string;
  #fetch: typeof fetch;

  constructor(config: OpenAICompatibleConfig) {
    this.id = config.id;
    this.kind = config.kind;
    this.models = config.models;
    this.#baseUrl = config.baseUrl.replace(/\/$/, "");
    this.#apiKeyEnv = config.apiKeyEnv;
    this.#fetch = config.fetchImpl ?? fetch;
  }

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (this.#apiKeyEnv) {
      // envparity-reads OPENAI_API_KEY ANTHROPIC_API_KEY GEMINI_API_KEY DEEPSEEK_API_KEY MISTRAL_API_KEY XAI_API_KEY
      const key = process.env[this.#apiKeyEnv];
      if (!key) {
        throw new Error(
          `missing API key: set environment variable ${this.#apiKeyEnv} for provider ${this.id}`,
        );
      }
      headers.authorization = `Bearer ${key}`;
    }
    const res = await this.#fetch(`${this.#baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: req.model,
        messages: req.messages,
        temperature: req.temperature,
        max_tokens: req.maxTokens,
      }),
    });
    if (!res.ok) {
      // Status only: response bodies can echo request details.
      throw new Error(`provider ${this.id} returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const text = data.choices?.[0]?.message?.content ?? "";
    return {
      providerId: this.id,
      model: req.model,
      text,
      usage: {
        promptTokens: data.usage?.prompt_tokens,
        completionTokens: data.usage?.completion_tokens,
      },
    };
  }
}

/**
 * Known provider presets. Model lists are starting points — edit them
 * to the models your account/server actually serves. Costs are
 * omitted where they change often; routing treats unknown cost
 * neutrally except for the explicit ceiling filter.
 */
export const PRESETS: Record<string, OpenAICompatibleConfig> = {
  openai: {
    id: "openai",
    kind: "cloud",
    baseUrl: "https://api.openai.com/v1",
    apiKeyEnv: "OPENAI_API_KEY",
    models: [{ id: "gpt-4o-mini", capabilities: ["chat", "code", "tools", "vision"] }],
  },
  anthropic: {
    id: "anthropic",
    kind: "cloud",
    baseUrl: "https://api.anthropic.com/v1",
    apiKeyEnv: "ANTHROPIC_API_KEY",
    models: [{ id: "claude-sonnet-4-5", capabilities: ["chat", "code", "tools", "vision"] }],
  },
  gemini: {
    id: "gemini",
    kind: "cloud",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKeyEnv: "GEMINI_API_KEY",
    models: [{ id: "gemini-2.5-flash", capabilities: ["chat", "code", "tools", "vision"] }],
  },
  deepseek: {
    id: "deepseek",
    kind: "cloud",
    baseUrl: "https://api.deepseek.com/v1",
    apiKeyEnv: "DEEPSEEK_API_KEY",
    models: [{ id: "deepseek-chat", capabilities: ["chat", "code", "tools"] }],
  },
  mistral: {
    id: "mistral",
    kind: "cloud",
    baseUrl: "https://api.mistral.ai/v1",
    apiKeyEnv: "MISTRAL_API_KEY",
    models: [{ id: "mistral-small-latest", capabilities: ["chat", "code", "tools"] }],
  },
  xai: {
    id: "xai",
    kind: "cloud",
    baseUrl: "https://api.x.ai/v1",
    apiKeyEnv: "XAI_API_KEY",
    models: [{ id: "grok-4", capabilities: ["chat", "code", "tools"] }],
  },
  ollama: {
    id: "ollama",
    kind: "local",
    baseUrl: "http://localhost:11434/v1",
    models: [{ id: "llama3.1", capabilities: ["chat", "code"], costPer1kTokensUsd: 0 }],
  },
  "lm-studio": {
    id: "lm-studio",
    kind: "local",
    baseUrl: "http://localhost:1234/v1",
    models: [{ id: "local-model", capabilities: ["chat", "code"], costPer1kTokensUsd: 0 }],
  },
};

export function presetProvider(name: string): OpenAICompatibleProvider {
  const preset = PRESETS[name];
  if (!preset) throw new Error(`unknown provider preset: ${name}`);
  return new OpenAICompatibleProvider(preset);
}
