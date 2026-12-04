"use client";

import { LIMITS, reviewResumeSchema, type ReviewResumeInput } from "@promptly/shared";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { SlowHint } from "@/components/layout/slow-hint";
import { useExtractResume } from "@/hooks/use-resume";
import { useSlowPending } from "@/hooks/use-slow-pending";
import { describeError } from "@/lib/error-message";
import { toFieldErrors, type FieldErrors } from "@/lib/form-errors";

type ResumeFormProps = {
  onSubmit: (input: ReviewResumeInput) => void;
  isPending: boolean;
};
const MAX_FILE_MB = LIMITS.MAX_RESUME_FILE_BYTES / (1024 * 1024);

export function ResumeForm({ onSubmit, isPending }: ResumeFormProps) {
  const extract = useExtractResume();
  const slow = useSlowPending(isPending);

  const [resumeText, setResumeText] = useState("");
  // Known only when the text came from an uploaded file.
  const [pageCount, setPageCount] = useState<number | undefined>(undefined);
  const [fileName, setFileName] = useState<string | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [fileError, setFileError] = useState<string | null>(null);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    // Let the user choose the same file again later.
    input.value = "";

    if (!file) return;

    setFileError(null);

    if (file.size > LIMITS.MAX_RESUME_FILE_BYTES) {
      setFileError(`The file is too large (${MAX_FILE_MB} MB maximum).`);
      return;
    }

    extract.mutate(file, {
      onSuccess: (data) => {
        setResumeText(data.text);
        setPageCount(data.pageCount);
        setFileName(file.name);
        setFieldErrors((current) => ({ ...current, resumeText: undefined }));
      },
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = reviewResumeSchema.safeParse({ resumeText, jobDescription, pageCount });

    if (!result.success) {
      setFieldErrors(toFieldErrors(result.error.issues));
      return;
    }

    setFieldErrors({});
    onSubmit(result.data);
  }

  const tooLong = resumeText.length > LIMITS.MAX_RESUME_CHARS;
  const extractMessage = fileError ?? (extract.error ? describeError(extract.error) : null);

  return (
    <form method="post" onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="resume-file" className="block text-sm font-medium">
          Your resume
        </label>
        <input
          id="resume-file"
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          onChange={handleFile}
          disabled={extract.isPending || isPending}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-neutral-300 file:bg-white file:px-3 file:py-1.5 file:text-sm disabled:opacity-50"
        />
        <p role="status" className="text-sm text-neutral-500">
          {extract.isPending
            ? "Reading your file…"
            : fileName
              ? `Read ${fileName}. Check the text below and fix anything that looks wrong.`
              : `Upload a PDF or text file (up to ${MAX_FILE_MB} MB, text-based PDFs only), or paste the text below.`}
        </p>
        {extractMessage && (
          <p role="alert" className="text-sm text-red-600">
            {extractMessage}
          </p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="resume-text" className="block text-sm font-medium">
          Resume text
        </label>
        <textarea
          id="resume-text"
          value={resumeText}
          onChange={(event) => setResumeText(event.target.value)}
          rows={12}
          aria-invalid={fieldErrors.resumeText ? true : undefined}
          aria-describedby="resume-help"
          className="w-full rounded-md border border-neutral-300 px-3 py-2 font-mono text-xs outline-none focus:border-neutral-900 aria-invalid:border-red-500"
        />
        <div id="resume-help" className="flex justify-between gap-4 text-sm">
          <span className="text-neutral-500">
            Your name, email, phone, address and links are removed before the AI sees your resume. The checks that need
            them run on our server only.
          </span>
          <span className={tooLong ? "shrink-0 font-medium text-red-600" : "shrink-0 text-neutral-500"}>
            {resumeText.length.toLocaleString("en-US")} / {LIMITS.MAX_RESUME_CHARS.toLocaleString("en-US")}
          </span>
        </div>
        {fieldErrors.resumeText && <p className="text-sm text-red-600">{fieldErrors.resumeText}</p>}
      </div>

      <div className="space-y-1">
        <label htmlFor="job-description" className="block text-sm font-medium">
          Job description <span className="font-normal text-neutral-500">(optional)</span>
        </label>
        <textarea
          id="job-description"
          value={jobDescription}
          onChange={(event) => setJobDescription(event.target.value)}
          rows={7}
          aria-invalid={fieldErrors.jobDescription ? true : undefined}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-900 aria-invalid:border-red-500"
        />
        <p className="text-sm text-neutral-500">Add it to see how well you match the role.</p>
        {fieldErrors.jobDescription && <p className="text-sm text-red-600">{fieldErrors.jobDescription}</p>}
      </div>

      <div className="space-y-2">
        <button
          type="submit"
          disabled={isPending || extract.isPending}
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {isPending ? "Reviewing…" : "Review my resume"}
        </button>
        <SlowHint show={slow} />
      </div>
    </form>
  );
}
