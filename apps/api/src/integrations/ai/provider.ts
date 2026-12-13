// M19 LLM provider seam (spec M19 §8, D-1). The app talks to a model only through LlmProvider.
// PR 1 ships no real adapter: the Anthropic adapter comes in a later PR behind a flag, and no vendor SDK is imported here.
// Callers never reach a provider directly; they go through modules/ai/service.ts, which enforces budget and PII rules.

export type LlmRole = "system" | "user";

export type LlmMessage = { role: LlmRole; content: string };

export type LlmRequest = {
  /** Model id from the registry in models.ts. Plain string at this seam. */
  modelId: string;
  messages: LlmMessage[];
  maxOutputTokens: number;
};

export type LlmStopReason = "end_turn" | "max_tokens" | "other";

export type LlmUsage = { promptTokens: number; completionTokens: number };

export type LlmResponse = {
  text: string;
  usage: LlmUsage;
  stopReason: LlmStopReason;
};

export interface LlmProvider {
  /** Stable key for logs and the registry, e.g. "fake". Never a secret. */
  readonly key: string;
  complete(request: LlmRequest): Promise<LlmResponse>;
}

/** Raised by an adapter when the upstream call fails. The service records a failed run and does not retry. */
export class LlmProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmProviderError";
  }
}
