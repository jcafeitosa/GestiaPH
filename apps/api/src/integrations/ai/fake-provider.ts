// Scripted provider for tests. It records every request it receives, so tests can assert what would have left the
// system. Replies are consumed in order; an exhausted script throws, so a test that makes too many calls fails loudly.
import { LlmProviderError, type LlmRequest, type LlmResponse } from "./provider.ts";

export type FakeReply =
  | { text: string; promptTokens?: number; completionTokens?: number; stopReason?: LlmResponse["stopReason"] }
  | { error: string };

export class FakeLlmProvider {
  readonly key = "fake";
  /** Deep copies of every request, in call order. */
  readonly requests: LlmRequest[] = [];
  private readonly script: FakeReply[];

  constructor(script: FakeReply[]) {
    this.script = [...script];
  }

  async complete(request: LlmRequest): Promise<LlmResponse> {
    this.requests.push(structuredClone(request));
    const next = this.script.shift();
    if (!next) throw new Error("FakeLlmProvider: script exhausted (the test made more calls than it scripted)");
    if ("error" in next) throw new LlmProviderError(next.error);
    return {
      text: next.text,
      usage: { promptTokens: next.promptTokens ?? 0, completionTokens: next.completionTokens ?? 0 },
      stopReason: next.stopReason ?? "end_turn",
    };
  }
}
