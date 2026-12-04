import { z } from "zod";

import { llm } from "../../llm/index.js";
import { buildJobMatchPrompt } from "../../llm/prompts/resume-prompts.js";
import { logger } from "../../lib/logger.js";
import { scoreJobMatch } from "./job-match.js";

export const jobMatchSchema = z.object({
  summary: z.string().trim().min(1).max(700),
  requirements: z
    .array(
      z.object({
        requirement: z.string().trim().min(1).max(200),
        importance: z.enum(["must", "nice"]),
        status: z.enum(["met", "partial", "missing"]),
        evidence: z.string().trim().max(500).nullable(),
      }),
    )
    .max(20),
});

// `redactedResume` must already have gone through redactPersonalInfo.
export async function generateJobMatch(userId: string, redactedResume: string, jobDescription: string) {
  const { system, userMessage } = buildJobMatchPrompt(redactedResume, jobDescription);

  const result = await llm.generateJson(
    { system, messages: [{ role: "user", content: userMessage }], maxOutputTokens: 4000 },
    jobMatchSchema,
  );

  const report = scoreJobMatch({
    summary: result.data.summary,
    requirements: result.data.requirements,
    sentResume: redactedResume,
  });

  // Lengths and counts only: never the resume, the job description or the model's answer.
  logger.info(
    {
      userId,
      resumeLength: redactedResume.length,
      jobDescriptionLength: jobDescription.length,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      model: result.model,
      finishReason: result.finishReason,
      requirements: report.requirements.length,
      score: report.score,
      ...report.counts,
    },
    "Job match generated",
  );

  return { report, usage: result.usage };
}
