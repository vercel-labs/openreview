import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { CompatibleLanguageModel } from "@workflow/ai/agent";

import { env } from "@/lib/env";

const DEFAULT_MODEL = "anthropic/claude-sonnet-4.6";

/**
 * Builds the review model from an OpenAI-compatible endpoint, so a self-hosted
 * deployment can point at any gateway that speaks `/chat/completions` — a
 * hosted one, or a local vLLM or Ollama server.
 *
 * Marked as a step so the workflow runtime can pass the factory across the
 * `DurableAgent` step boundary — the provider instance is built inside the
 * streaming step and never gets serialized. Building it needs no I/O, so the
 * function awaits nothing, but `DurableAgent` requires a factory returning a
 * promise and step functions must be async.
 */
// oxlint-disable-next-line require-await
const customGatewayModel = async (): Promise<CompatibleLanguageModel> => {
  "use step";

  const gateway = createOpenAICompatible({
    apiKey: env.MODEL_API_KEY,
    // Only reached when `MODEL_BASE_URL` is set, see `resolveModel` below.
    baseURL: env.MODEL_BASE_URL ?? "",
    // Ask for `stream_options.include_usage` so the token budget in `runAgent`
    // keeps receiving usage counts on streamed responses.
    includeUsage: true,
    name: "custom-gateway",
  });

  // `@workflow/ai` types its model boundary against the AI SDK v2 language
  // model, while `@ai-sdk/openai-compatible` returns a v3 one. The two are
  // structurally compatible at runtime — the durable agent calls `doStream`
  // with v2-shaped options, which v3 models accept — but the tool union does
  // not line up, so the boundary needs an explicit cast.
  return gateway.chatModel(
    env.MODEL ?? DEFAULT_MODEL
  ) as unknown as CompatibleLanguageModel;
};

/**
 * Picks where the agent's model comes from. Setting `MODEL_BASE_URL` routes
 * every call through that OpenAI-compatible endpoint; otherwise the plain
 * model string is resolved through the Vercel AI Gateway as before.
 */
export const resolveModel = ():
  | string
  | (() => Promise<CompatibleLanguageModel>) =>
  env.MODEL_BASE_URL ? customGatewayModel : (env.MODEL ?? DEFAULT_MODEL);
