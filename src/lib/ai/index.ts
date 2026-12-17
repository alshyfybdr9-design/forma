import "server-only";
import { getAIProviderId, requireAnthropicConfig, requireGeminiConfig } from "@/lib/env";
import { ConfigurationError } from "@/lib/errors";
import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import type { AIProvider } from "./types";

/**
 * Central provider factory. Keeps generation/editing code independent from the vendor.
 */
export function getAIProvider(): AIProvider {
  const provider = getAIProviderId();
  if (provider === "gemini") {
    return new GeminiProvider(requireGeminiConfig());
  }
  if (provider === "anthropic") {
    return new AnthropicProvider(requireAnthropicConfig());
  }
  throw new ConfigurationError(
    `AI provider "${provider}" is not supported. Use AI_PROVIDER=gemini or AI_PROVIDER=anthropic.`,
  );
}
