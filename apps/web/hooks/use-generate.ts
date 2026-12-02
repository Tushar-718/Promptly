"use client";

import type { GenerateInput } from "@promptly/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export type GenerateOutput = {
  output: string;
  // Only translate returns this.
  detectedLanguage?: "en" | "hi" | "other";
  usage: { inputTokens: number; outputTokens: number };
};

export function useGenerate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: GenerateInput) => apiFetch<GenerateOutput>("/generate", { method: "POST", body: input }),
    onError: (error) => {
      // The session is over (the refresh also failed): the layout will send the user to /login.
      if (error instanceof ApiError && error.status === 401) {
        queryClient.setQueryData(queryKeys.me, null);
      }
    },
  });
}
