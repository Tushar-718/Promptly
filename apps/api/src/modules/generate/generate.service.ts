import type { GenerateInput } from "@promptly/shared";

import { buildPrompt } from "../../llm/prompts/operation-prompts.js";
import { llm } from "../../llm/index.js";
import { logger } from "../../lib/logger.js";

export async function generateText(userId: string, request: GenerateInput) {
  const { system, userMessage } = buildPrompt(request);

  const result = await llm.generate({
    system,
    messages: [
      {
        role: "user",
        content: userMessage,
      },
    ],
  });

  // Log metadata only. Never log user content or prompts.
  logger.info(
    {
      userId,
      operation: request.operation,
      inputLength: request.input.length,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      model: result.model,
      finishReason: result.finishReason,
    },
    "Text generation completed",
  );

  return {
    output: result.text,
    usage: result.usage,
  };
}
