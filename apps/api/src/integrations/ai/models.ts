// Model registry: ids as strings only (spec M19 §8, ADR-013). No pricing or vendor SDK here.
// The ids are the single place a model name appears; the rest of the code uses LLM_MODELS.

export const LLM_MODELS = {
  fable: "claude-fable-5-2",
  opus: "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-5-5",
} as const;

export type LlmModelId = (typeof LLM_MODELS)[keyof typeof LLM_MODELS];

export const LLM_MODEL_IDS: readonly LlmModelId[] = Object.values(LLM_MODELS);

export function isKnownModelId(id: string): id is LlmModelId {
  return (LLM_MODEL_IDS as readonly string[]).includes(id);
}
