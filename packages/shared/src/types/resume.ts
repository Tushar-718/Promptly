export type AtsCheckStatus = "pass" | "partial" | "fail";

export type AtsCheck = {
  id: string;
  label: string;
  weight: number;
  // 0 = fails completely, 1 = passes completely
  score: number;
  status: AtsCheckStatus;
  // One plain sentence the user can act on
  detail: string;
};

export type AtsReport = {
  // 0-100, computed from the checks. The AI model never produces this number.
  score: number;
  level: "strong" | "fair" | "weak";
  checks: AtsCheck[];
  stats: {
    wordCount: number;
    pageCount: number;
    quantifiedLines: number;
    actionVerbLines: number;
  };
};

export type RequirementImportance = "must" | "nice";

// "unverified" is never given by the model: the API sets it when the model claims a
// requirement is met but the quote it gave cannot be found in the resume.
export type RequirementStatus = "met" | "partial" | "missing" | "unverified";

export type JobRequirement = {
  requirement: string;
  importance: RequirementImportance;
  status: RequirementStatus;
  // A quote from the resume, checked by the API. null when nothing was found.
  evidence: string | null;
};

export type JobMatchReport = {
  // 0-100 computed from the requirements, or null when the job description gave too little to judge.
  score: number | null;
  level: "strong" | "partial" | "weak" | "unknown";
  summary: string;
  requirements: JobRequirement[];
  counts: { met: number; partial: number; missing: number; unverified: number };
};

export type ResumeStrength = { point: string; evidence: string };
export type ResumeWeakness = { point: string; evidence: string | null; fix: string };

export type ResumeFeedbackReport = {
  summary: string;
  strengths: ResumeStrength[];
  weaknesses: ResumeWeakness[];
};

export type RedactionSummary = {
  name: number;
  email: number;
  phone: number;
  link: number;
  location: number;
  personalDetail: number;
};

export type ResumeReviewResponse = {
  ats: AtsReport;
  feedback: ResumeFeedbackReport;
  // null when no job description was given
  match: JobMatchReport | null;
  privacy: {
    removed: RedactionSummary;
    // The exact resume text that was sent to the AI provider
    sentText: string;
  };
  usage: { inputTokens: number; outputTokens: number };
};
