import { extractText, getDocumentProxy } from "unpdf";
import { LIMITS } from "@promptly/shared";

import { AppError } from "../../lib/errors.js";

export type ExtractedResume = { text: string; pageCount: number };

// The client-supplied mimetype can be faked, so the file's own bytes decide.
function looksLikePdf(buffer: Buffer) {
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

function decodeUtf8(buffer: Buffer): string | null {
  if (buffer.includes(0)) return null; // a NUL byte means binary data, not text
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return null;
  }
}

// Word and other editors draw bullets with a symbol font, which a PDF reader extracts as
// private-use characters (U+F0B7 and friends). They are bullets, not broken text.
const SYMBOL_FONT_BULLETS = /[\uF0B7\uF0A7\uF076\uF0D8\uF0FC\uF06E\uF09F\uF0A8\uF02D\uF0B2\uF0B0]/g;
// PDF text comes out with odd spacing. Make it predictable for the checks and the model.
export function cleanText(raw: string) {
  return raw
    .replace(SYMBOL_FONT_BULLETS, "•")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/[ \t\u00A0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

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
