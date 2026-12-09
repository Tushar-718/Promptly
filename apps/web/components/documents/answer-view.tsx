"use client";

import type { AskDocumentResponse } from "@promptly/shared";
import { useState } from "react";

type AnswerViewProps = {
  result: AskDocumentResponse;
  // A text file has a single "page", which is not worth showing.
  showPages: boolean;
};

function pageLabel(start: number, end: number) {
  return start === end ? `page ${start}` : `pages ${start}–${end}`;
}

export function AnswerView({ result, showPages }: AnswerViewProps) {
  const [openSource, setOpenSource] = useState<number | null>(null);

  function showSource(n: number) {
    setOpenSource(n);
    document.getElementById(`source-${n}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  // "…five days [1][2]." becomes text and clickable [1] [2] buttons.
  const parts = result.answer.split(/(\[\d+\])/g);

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="space-y-2">
        <h3 className="text-sm font-medium">Answer</h3>
        <p
          className={`whitespace-pre-wrap rounded-md border p-3 text-sm ${
            result.found ? "border-neutral-200" : "border-neutral-200 bg-neutral-50 text-neutral-600"
          }`}
        >
          {parts.map((part, i) => {
            const match = /^\[(\d+)\]$/.exec(part);

            if (!match) return part;

            const n = Number(match[1]);

            return (
              <button
                key={i}
                onClick={() => showSource(n)}
                aria-label={`Show source ${n}`}
                className="mx-0.5 rounded bg-neutral-100 px-1 text-xs font-medium text-neutral-700 hover:bg-neutral-200"
              >
                {n}
              </button>
            );
          })}
        </p>
        {!result.found && (
          <p className="text-sm text-neutral-500">Try asking in different words, or check that the document covers it.</p>
        )}
      </div>

      {result.sources.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Sources</h3>
          <ul className="space-y-2">
            {result.sources.map((source) => {
              const open = openSource === source.n;

              return (
                <li key={source.n} id={`source-${source.n}`} className="rounded-md border border-neutral-200 text-sm">
                  <button
                    onClick={() => setOpenSource(open ? null : source.n)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left"
                  >
                    <span className="font-medium">
                      Source {source.n}
                      {showPages && (
                        <span className="font-normal text-neutral-500">
                          {" "}
                          · {pageLabel(source.pageStart, source.pageEnd)}
                        </span>
                      )}
                    </span>
                    <span aria-hidden="true" className="text-neutral-400">
                      {open ? "Hide" : "Show"}
                    </span>
                  </button>
                  {open && (
                    <p className="whitespace-pre-wrap border-t border-neutral-200 px-3 py-2 text-neutral-600">
                      {source.text}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
