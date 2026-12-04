import { z } from "zod";

import { llm } from "../../llm/index.js";
import { buildResumeFeedbackPrompt } from "../../llm/prompts/resume-prompts.js";
import { logger } from "../../lib/logger.js";
import { keepVerifiedFeedback } from "./evidence.js";

export const resumeFeedbackSchema = z.object({
  summary: z.string().trim().min(1).max(700),
  strengths: z
    .array(z.object({ point: z.string().trim().min(1).max(250), evidence: z.string().trim().min(1).max(500) }))
    .max(6),
  weaknesses: z
    .array(
      z.object({
        point: z.string().trim().min(1).max(250),
        evidence: z.string().trim().max(500).nullable(),
        fix: z.string().trim().min(1).max(500),
      }),
    )
    .max(6),
});

// `redactedText` must already have gone through redactPersonalInfo: it is sent as it is.
export async function generateResumeFeedback(userId: string, redactedText: string) {
  const { system, userMessage } = buildResumeFeedbackPrompt(redactedText);

  const result = await llm.generateJson(
    { system, messages: [{ role: "user", content: userMessage }], maxOutputTokens: 4000 },
    resumeFeedbackSchema,
  );

  const { feedback, dropped } = keepVerifiedFeedback(result.data, redactedText);

  // Lengths and counts only: never the resume text or the model's answer.
  logger.info(
    {
      userId,
      resumeLength: redactedText.length,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      model: result.model,
      finishReason: result.finishReason,
      strengths: feedback.strengths.length,
      weaknesses: feedback.weaknesses.length,
      droppedStrengths: dropped.strengths,
      droppedWeaknesses: dropped.weaknesses,
    },
    "Resume feedback generated",
  );

  return { feedback, usage: result.usage, dropped };
}
