"use client";

import { useState } from "react";
import { describeError } from "@/lib/error-message";
import type { GenerateOutput } from "@/hooks/use-generate";
import { useSlowPending } from "@/hooks/use-slow-pending";
import { SlowHint } from "@/components/layout/slow-hint";

const LANGUAGE_NAMES = { en: "English", hi: "Hindi", other: "another language" } as const;

// function errorMessage(error: Error) {
//   if (error instanceof ApiError && error.code === "RATE_LIMITED" && error.retryAfterSeconds) {
//     const minutes = Math.ceil(error.retryAfterSeconds / 60);

//     return `You've reached the limit of AI requests. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`;
//   }

//   return error.message;
// }

type ResultPanelProps = {
  result: GenerateOutput | undefined;
  error: Error | null;
  isPending: boolean;
};

export function ResultPanel({ result, error, isPending }: ResultPanelProps) {
  const [copied, setCopied] = useState(false);
  const slow = useSlowPending(isPending);

  async function copy() {
    if (!result) return;

    try {
      await navigator.clipboard.writeText(result.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked by the browser: nothing useful to show.
    }
  }

  if (isPending) {
    return (
      <div className="space-y-1">
        <p role="status" className="text-sm text-neutral-500">
          Working on it… this can take a few seconds.
        </p>
        <SlowHint show={slow} />
      </div>
    );
  }

  if (error) {
    return (
      <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        {describeError(error)}
      </p>
    );
  }

  if (!result) return null;

  return (
    <section aria-label="Result" className="space-y-3 rounded-md border border-neutral-200 p-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-medium">Result</h2>
        <button onClick={copy} className="rounded-md border border-neutral-300 px-3 py-1 text-sm">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      {result.detectedLanguage && (
        <p className="text-sm text-neutral-500">Detected language: {LANGUAGE_NAMES[result.detectedLanguage]}</p>
      )}

      <p className="whitespace-pre-wrap text-sm leading-6">{result.output}</p>

      <p className="text-xs text-neutral-500">
        AI can make mistakes: check important details. Tokens used: {result.usage.inputTokens} in,{" "}
        {result.usage.outputTokens} out.
      </p>
    </section>
  );
}
