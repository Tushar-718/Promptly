"use client";

import { LIMITS, askDocumentSchema, type DocumentDto } from "@promptly/shared";
import { useState, type FormEvent } from "react";
import { AnswerView } from "@/components/documents/answer-view";
import { SlowHint } from "@/components/layout/slow-hint";
import { useAskDocument } from "@/hooks/use-documents";
import { useSlowPending } from "@/hooks/use-slow-pending";
import { describeError } from "@/lib/error-message";

// The parent gives this component a new key for each document, so its state starts fresh.
export function AskPanel({ document }: { document: DocumentDto }) {
  const ask = useAskDocument(document.id);
  const slow = useSlowPending(ask.isPending);
  const [question, setQuestion] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = askDocumentSchema.safeParse({ question });

    if (!result.success) {
      setValidationError(result.error.issues[0]?.message ?? "Check your question");
      return;
    }

    setValidationError(null);
    ask.mutate(result.data.question);
  }

  const tooLong = question.length > LIMITS.MAX_QUESTION_CHARS;
  const error = validationError ?? (ask.error ? describeError(ask.error) : null);

  return (
    <section aria-labelledby="ask-heading" className="space-y-4 rounded-md border border-neutral-200 p-4">
      <h2 id="ask-heading" className="font-medium">
        Ask about <span className="break-words">{document.filename}</span>
      </h2>

      <form method="post" onSubmit={handleSubmit} noValidate className="space-y-2">
        <label htmlFor="question" className="block text-sm font-medium">
          Your question
        </label>
        <textarea
          id="question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          aria-invalid={validationError ? true : undefined}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-900 aria-invalid:border-red-500"
        />
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className={tooLong ? "font-medium text-red-600" : "text-neutral-500"}>
            {question.length} / {LIMITS.MAX_QUESTION_CHARS}
          </span>
          <button
            type="submit"
            disabled={ask.isPending}
            className="rounded-md bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            {ask.isPending ? "Searching…" : "Ask"}
          </button>
        </div>
        <SlowHint show={slow} />
      </form>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {ask.data && !ask.isPending && <AnswerView result={ask.data} showPages={document.pageCount > 1} />}
    </section>
  );
}
