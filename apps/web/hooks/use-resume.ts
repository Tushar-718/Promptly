"use client";

import type { ResumeReviewResponse, ReviewResumeInput } from "@promptly/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export type ExtractedResume = { text: string; pageCount: number };

// If the session is over (the refresh also failed), the layout sends the user to /login.
function useEndSessionOn401() {
  const queryClient = useQueryClient();

  return (error: Error) => {
    if (error instanceof ApiError && error.status === 401) {
      queryClient.setQueryData(queryKeys.me, null);
    }
  };
}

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
