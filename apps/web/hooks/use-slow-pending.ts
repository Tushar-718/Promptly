"use client";

import { useEffect, useState } from "react";

// true once `isPending` has stayed true for `delayMs`. Resets when it ends.
export function useSlowPending(isPending: boolean, delayMs = 6000) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!isPending) return;

    const timer = setTimeout(() => setSlow(true), delayMs);

    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [isPending, delayMs]);

  return slow;
}
