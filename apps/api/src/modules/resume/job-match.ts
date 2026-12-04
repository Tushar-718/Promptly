import type { JobMatchReport, JobRequirement, RequirementImportance } from "@promptly/shared";

import { quoteAppearsIn } from "./evidence.js";

// What the model returns for each requirement (it can only say met, partial or missing).
export type ModelRequirement = {
  requirement: string;
  importance: RequirementImportance;
  status: "met" | "partial" | "missing";
  evidence: string | null;
};

const IMPORTANCE_WEIGHT: Record<RequirementImportance, number> = { must: 3, nice: 1 };
const STATUS_POINTS = { met: 1, partial: 0.5, missing: 0, unverified: 0 } as const;

// Fewer requirements than this is not enough to say anything about a fit.
const MIN_REQUIREMENTS = 3;

// The model's claim only counts when its quote really is in the resume that was sent.
function verify(item: ModelRequirement, sentResume: string): JobRequirement {
  if (item.status === "missing") {
    return { ...item, evidence: null };
  }

  const proven = item.evidence !== null && quoteAppearsIn(item.evidence, sentResume);

  return proven ? item : { ...item, status: "unverified", evidence: null };
}

export function scoreJobMatch(input: {
  summary: string;
  requirements: ModelRequirement[];
  sentResume: string;
}): JobMatchReport {
  const requirements = input.requirements.map((item) => verify(item, input.sentResume));

  const counts = { met: 0, partial: 0, missing: 0, unverified: 0 };
  for (const item of requirements) counts[item.status]++;

  if (requirements.length < MIN_REQUIREMENTS) {
    return { score: null, level: "unknown", summary: input.summary, requirements, counts };
  }

  const total = requirements.reduce((sum, item) => sum + IMPORTANCE_WEIGHT[item.importance], 0);
  const earned = requirements.reduce(
    (sum, item) => sum + IMPORTANCE_WEIGHT[item.importance] * STATUS_POINTS[item.status],
    0,
  );
  const score = Math.round((earned / total) * 100);

  return {
    score,
    level: score >= 75 ? "strong" : score >= 50 ? "partial" : "weak",
    summary: input.summary,
    // Must-haves first, and the gaps before the matches, so the screen leads with what matters.
    requirements: [...requirements].sort(
      (a, b) =>
        IMPORTANCE_WEIGHT[b.importance] - IMPORTANCE_WEIGHT[a.importance] ||
        STATUS_POINTS[a.status] - STATUS_POINTS[b.status],
    ),
    counts,
  };
}
