"use client";

import type { ResumeReviewResponse, ReviewResumeInput } from "@promptly/shared";
import { useMutation } from "@tanstack/react-query";
import { useEndSessionOn401 } from "@/hooks/use-end-session-on-401";
import { apiFetch } from "@/lib/api-client";

export type ExtractedResume = { text: string; pageCount: number };

export function useExtractResume() {
  const endSessionOn401 = useEndSessionOn401();

  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("file", file);

      return apiFetch<ExtractedResume>("/resume/extract", { method: "POST", body: form });
    },
    onError: endSessionOn401,
  });
}

export function useReviewResume() {
  const endSessionOn401 = useEndSessionOn401();

  return useMutation({
    mutationFn: (input: ReviewResumeInput) =>
      apiFetch<ResumeReviewResponse>("/resume/review", { method: "POST", body: input }),
    onError: endSessionOn401,
  });
}
