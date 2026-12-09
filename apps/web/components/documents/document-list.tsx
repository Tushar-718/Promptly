"use client";

import { LIMITS, type DocumentDto } from "@promptly/shared";
import { useDeleteDocument } from "@/hooks/use-documents";
import { describeError } from "@/lib/error-message";

const STATUS = {
  processing: { text: "Processing…", style: "bg-amber-50 text-amber-700" },
  ready: { text: "Ready", style: "bg-green-50 text-green-700" },
  failed: { text: "Failed", style: "bg-red-50 text-red-700" },
} as const;

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type DocumentListProps = {
  documents: DocumentDto[];
  selectedId: string | null;
  onSelect: (documentId: string) => void;
};

export function DocumentList({ documents, selectedId, onSelect }: DocumentListProps) {
  const remove = useDeleteDocument();

  function handleDelete(document: DocumentDto) {
    if (window.confirm(`Delete "${document.filename}" and everything stored from it?`)) {
      remove.mutate(document.id);
    }
  }

  if (documents.length === 0) {
    return <p className="text-sm text-neutral-500">No documents yet. Upload one to start asking questions.</p>;
  }

  return (
    <div className="space-y-2">
      <h2 className="text-sm font-medium">
        Your documents ({documents.length} of {LIMITS.MAX_DOCUMENTS_PER_USER})
      </h2>
      {remove.error && (
        <p role="alert" className="text-sm text-red-600">
          {describeError(remove.error)}
        </p>
      )}
      <ul className="divide-y divide-neutral-200 rounded-md border border-neutral-200">
        {documents.map((document) => {
          const status = STATUS[document.status];
          // A document that is still processing cannot be asked yet, so it does not look selected.
          const selected = document.id === selectedId && document.status === "ready";

          return (
            <li key={document.id} className={`space-y-1 p-3 ${selected ? "bg-neutral-50" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words font-medium">{document.filename}</p>
                  <p className="text-sm text-neutral-500">
                    {document.pageCount} {document.pageCount === 1 ? "page" : "pages"} · {formatSize(document.sizeBytes)}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${status.style}`}>{status.text}</span>
                  <button
                    onClick={() => onSelect(document.id)}
                    disabled={document.status !== "ready"}
                    aria-pressed={selected}
                    className="rounded-md border border-neutral-300 px-3 py-1 disabled:opacity-40 aria-pressed:border-neutral-900 aria-pressed:font-medium"
                  >
                    {selected ? "Selected" : "Ask"}
                  </button>
                  <button
                    onClick={() => handleDelete(document)}
                    disabled={remove.isPending}
                    aria-label={`Delete ${document.filename}`}
                    className="rounded-md border border-neutral-300 px-3 py-1 text-red-700 disabled:opacity-40"
                  >
                    Delete
                  </button>
                </div>
              </div>
              {document.status === "failed" && document.error && (
                <p className="text-sm text-red-600">{document.error}</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
