"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export function QueryProvider({ children }: { children: ReactNode }) {
  // useState keeps ONE client for the whole life of the browser tab.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // A 401 or 400 will not change if we ask again, so don't retry.
        defaultOptions: { queries: { retry: false } },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
