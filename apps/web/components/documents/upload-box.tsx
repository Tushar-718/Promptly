"use client";

import { LIMITS } from "@promptly/shared";
import { useState, type ChangeEvent } from "react";
import { SlowHint } from "@/components/layout/slow-hint";
import { useUploadDocument } from "@/hooks/use-documents";
import { useSlowPending } from "@/hooks/use-slow-pending";
import { describeError } from "@/lib/error-message";

// Documents use the same upload limit as resumes.
const MAX_FILE_MB = LIMITS.MAX_RESUME_FILE_BYTES / (1024 * 1024);

type UploadBoxProps = {
  documentCount: number;
  onUploaded: (documentId: string) => void;
};

export function UploadBox({ documentCount, onUploaded }: UploadBoxProps) {
  const upload = useUploadDocument();
  const slow = useSlowPending(upload.isPending);
  const [fileError, setFileError] = useState<string | null>(null);

  const full = documentCount >= LIMITS.MAX_DOCUMENTS_PER_USER;

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    // Let the user choose the same file again later.
    input.value = "";

    if (!file) return;

    setFileError(null);

    if (!/\.(pdf|txt)$/i.test(file.name)) {
      setFileError("Choose a PDF or a plain text (.txt) file.");
      return;
    }

    if (file.size > LIMITS.MAX_RESUME_FILE_BYTES) {
      setFileError(`The file is too large (${MAX_FILE_MB} MB maximum).`);
      return;
    }

    upload.mutate(file, { onSuccess: (data) => onUploaded(data.document.id) });
  }

  const message = fileError ?? (upload.error ? describeError(upload.error) : null);

  return (
    <div className="space-y-2">
      <label htmlFor="document-file" className="block text-sm font-medium">
        Upload a document
      </label>
      <input
        id="document-file"
        type="file"
        accept=".pdf,.txt,application/pdf,text/plain"
        onChange={handleFile}
        disabled={upload.isPending || full}
        className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-neutral-300 file:bg-white file:px-3 file:py-1.5 file:text-sm disabled:opacity-50"
      />
      <p role="status" className="text-sm text-neutral-500">
        {upload.isPending
          ? "Uploading…"
          : full
            ? `You have ${LIMITS.MAX_DOCUMENTS_PER_USER} documents, the maximum. Delete one to add another.`
            : `PDF or text file, up to ${MAX_FILE_MB} MB and about ${LIMITS.MAX_DOCUMENT_CHARS.toLocaleString("en-US")} characters (roughly 60 pages). Text-based PDFs only.`}
      </p>
      {message && (
        <p role="alert" className="text-sm text-red-600">
          {message}
        </p>
      )}
      <SlowHint show={slow} />
    </div>
  );
}
