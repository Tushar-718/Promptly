import { z } from "zod";
import type { GenerateInput } from "@promptly/shared";

import { buildPrompt } from "../../llm/prompts/operation-prompts.js";
import { llm } from "../../llm/index.js";
import { logger } from "../../lib/logger.js";

const translationSchema = z.object({
  detectedLanguage: z.enum(["en", "hi", "other"]),
  translation: z.string().trim().min(1),
});

function logUsage(
  userId: string,
  request: GenerateInput,
  usage: { inputTokens: number; outputTokens: number },
  model: string,
  finishReason: string,
) {
  logger.info(
    {
      userId,
      operation: request.operation,
      inputLength: request.input.length,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      model,
      finishReason,
    },
    "Text generation completed",
  );
}

export async function generateText(userId: string, request: GenerateInput) {
  const { system, userMessage } = buildPrompt(request);

  const llmRequest = {
    system,
    messages: [
      {
        role: "user" as const,
        content: userMessage,
      },
    ],
  };

  if (request.operation === "translate") {
    const result = await llm.generateJson(llmRequest, translationSchema);

    logUsage(userId, request, result.usage, result.model, result.finishReason);

    return {
      output: result.data.translation,
      detectedLanguage: result.data.detectedLanguage,
      usage: result.usage,
    };
  }

  const result = await llm.generate(llmRequest);

  logUsage(userId, request, result.usage, result.model, result.finishReason);

  return {
    output: result.text,
    usage: result.usage,
  };
}
