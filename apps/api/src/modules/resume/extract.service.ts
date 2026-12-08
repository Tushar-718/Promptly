import { extractText, getDocumentProxy } from "unpdf";
import { LIMITS } from "@promptly/shared";

import { AppError } from "../../lib/errors.js";
import { cleanText, decodeUtf8, looksLikePdf } from "../../lib/file-text.js";

export type ExtractedResume = { text: string; pageCount: number };

export { cleanText };

async function extractFromPdf(buffer: Buffer): Promise<ExtractedResume> {
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(buffer));
  } catch {
    throw new AppError(
      422,
      "UNSUPPORTED_FILE_TYPE",
      "This PDF could not be read. It may be damaged or password-protected.",
    );
  }

  try {
    // Check the page count first: it is cheap, and stops a huge document early.
    if (pdf.numPages > LIMITS.MAX_RESUME_PAGES) {
      throw new AppError(422, "INPUT_TOO_LONG", `Resumes can have at most ${LIMITS.MAX_RESUME_PAGES} pages`);
    }

    const { text } = await extractText(pdf, { mergePages: true });
    const cleaned = cleanText(text);

    if (cleaned.length < LIMITS.MIN_RESUME_CHARS) {
      throw new AppError(
        422,
        "SCANNED_PDF",
        "No readable text was found. This looks like a scanned or image-only PDF. Export a text PDF or paste the text instead.",
      );
    }

    return { text: cleaned, pageCount: pdf.numPages };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export async function extractResumeText(file: { buffer: Buffer; mimetype: string }): Promise<ExtractedResume> {
  let result: ExtractedResume;

  if (looksLikePdf(file.buffer)) {
    result = await extractFromPdf(file.buffer);
  } else {
    const decoded = file.mimetype === "text/plain" ? decodeUtf8(file.buffer) : null;

    if (decoded === null) {
      throw new AppError(415, "UNSUPPORTED_FILE_TYPE", "Upload a PDF or a plain text (.txt) file");
    }

    const cleaned = cleanText(decoded);

    if (cleaned.length < LIMITS.MIN_RESUME_CHARS) {
      throw new AppError(400, "VALIDATION_ERROR", "The file has too little text to review");
    }

    result = { text: cleaned, pageCount: 1 };
  }

  if (result.text.length > LIMITS.MAX_RESUME_CHARS) {
    throw new AppError(413, "INPUT_TOO_LONG", "The resume text is too long");
  }

  return result;
}
