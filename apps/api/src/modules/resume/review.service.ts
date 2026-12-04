import type { ResumeReviewResponse, ReviewResumeInput } from "@promptly/shared";

import { logger } from "../../lib/logger.js";
import { computeAtsReport } from "./ats-score.js";
import { generateResumeFeedback } from "./feedback.service.js";
import { generateJobMatch } from "./job-match.service.js";
import { redactPersonalInfo, totalRedactions } from "./redact.js";

// About 500 words fit on a page. Used only when the client did not say how many pages there were.
function estimatePages(text: string) {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 500));
}

export async function reviewResume(userId: string, input: ReviewResumeInput): Promise<ResumeReviewResponse> {
  // 1. The ATS checks need the real contact details, and they never leave this server.
  const ats = computeAtsReport({
    text: input.resumeText,
    pageCount: input.pageCount ?? estimatePages(input.resumeText),
  });

  // 2. Everything that goes to the AI provider is the redacted copy.
  const { text: sentText, counts } = redactPersonalInfo(input.resumeText);

  // 3. The two AI calls do not depend on each other, so they run together.
  const [feedbackResult, matchResult] = await Promise.all([
    generateResumeFeedback(userId, sentText),
    input.jobDescription ? generateJobMatch(userId, sentText, input.jobDescription) : Promise.resolve(null),
  ]);

  const usage = {
    inputTokens: feedbackResult.usage.inputTokens + (matchResult?.usage.inputTokens ?? 0),
    outputTokens: feedbackResult.usage.outputTokens + (matchResult?.usage.outputTokens ?? 0),
  };

  // Numbers and flags only: never the resume, the job description or any model output.
  logger.info(
    {
      userId,
      atsScore: ats.score,
      matchScore: matchResult?.report.score ?? null,
      withJobDescription: Boolean(input.jobDescription),
      redactions: totalRedactions(counts),
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    },
    "Resume review completed",
  );

  return {
    ats,
    feedback: feedbackResult.feedback,
    match: matchResult?.report ?? null,
    privacy: { removed: counts, sentText },
    usage,
  };
}
