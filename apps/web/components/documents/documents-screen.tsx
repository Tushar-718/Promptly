"use client";

import { useState } from "react";
import { AskPanel } from "@/components/documents/ask-panel";
import { DocumentList } from "@/components/documents/document-list";
import { UploadBox } from "@/components/documents/upload-box";
import { SlowHint } from "@/components/layout/slow-hint";
import { useDocuments } from "@/hooks/use-documents";
import { useSlowPending } from "@/hooks/use-slow-pending";
import { describeError } from "@/lib/error-message";

export function DocumentsScreen() {
  const documents = useDocuments();
  const slow = useSlowPending(documents.isPending);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const list = documents.data ?? [];
  // If the selected document was deleted, there is simply nothing selected any more.
  const selected = list.find((document) => document.id === selectedId) ?? null;

  return (
    <div className="space-y-8">
      <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Your documents are sent to Google&apos;s Gemini API to be searched and answered. On the free tier, Google may use
        them to improve its products. Don&apos;t upload private or confidential files.
      </p>

      <UploadBox documentCount={list.length} onUploaded={setSelectedId} />

      {documents.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {describeError(documents.error)}
        </p>
      )}

      {documents.isPending ? (
        <div className="space-y-2 text-sm text-neutral-500">
          <p>Loading your documents…</p>
          <SlowHint show={slow} />
        </div>
      ) : (
        <DocumentList documents={list} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
      )}

      {selected && selected.status === "ready" && <AskPanel key={selected.id} document={selected} />}
      {!selected && list.some((document) => document.status === "ready") && (
        <p className="text-sm text-neutral-500">Choose a ready document and press Ask to question it.</p>
      )}
    </div>
  );
}
