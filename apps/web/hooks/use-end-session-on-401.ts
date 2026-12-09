"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

// If the session is over (the refresh also failed), the layout sends the user to /login.
export function useEndSessionOn401() {
  const queryClient = useQueryClient();

  return (error: Error) => {
    if (error instanceof ApiError && error.status === 401) {
      queryClient.setQueryData(queryKeys.me, null);
    }
  };
}
