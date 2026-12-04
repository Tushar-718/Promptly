import { z } from "zod";

import { LIMITS } from "../constants.ts";

// An empty job description box means "no job description", not an error.
const optionalJobDescription = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string()
    .trim()
    .min(LIMITS.MIN_JOB_DESCRIPTION_CHARS, "The job description looks too short")
    .max(LIMITS.MAX_JOB_DESCRIPTION_CHARS, "The job description is too long")
    .optional(),
);

export const reviewResumeSchema = z.object({
  resumeText: z
    .string()
    .trim()
    .min(LIMITS.MIN_RESUME_CHARS, "The resume text looks too short")
    .max(LIMITS.MAX_RESUME_CHARS, "The resume text is too long"),
  jobDescription: optionalJobDescription,
  // Sent by the upload screen (from /resume/extract). For pasted text it is left out.
  pageCount: z.number().int().min(1).max(LIMITS.MAX_RESUME_PAGES).optional(),
});

export type ReviewResumeInput = z.infer<typeof reviewResumeSchema>;
