// Process-wide provider slot. PR 1 configures nothing: production has no real provider, so resolveLlmProvider() returns
// null and /v1/ai/ask answers 503 aiNotConfigured. Tests inject FakeLlmProvider through configureLlmProvider and reset it.
import type { LlmProvider } from "./provider.ts";

let configured: LlmProvider | null = null;

export function configureLlmProvider(provider: LlmProvider | null): void {
  configured = provider;
}

export function resolveLlmProvider(): LlmProvider | null {
  return configured;
}
