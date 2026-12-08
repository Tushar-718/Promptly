import { extractText, getDocumentProxy } from "unpdf";
import { LIMITS } from "@promptly/shared";

import { AppError } from "../lib/errors.js";
import { cleanText, decodeUtf8, looksLikePdf } from "../lib/file-text.js";

export type DocumentText = { pages: string[]; mimeType: "application/pdf" | "text/plain" };

// Postgres cannot store half of an emoji, which a badly built PDF can produce.
const tidy = (text: string) => cleanText(text).toWellFormed();

async function extractPdfPages(buffer: Buffer): Promise<string[]> {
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
    if (pdf.numPages > LIMITS.MAX_DOCUMENT_PAGES) {
      throw new AppError(422, "INPUT_TOO_LONG", `Documents can have at most ${LIMITS.MAX_DOCUMENT_PAGES} pages`);
    }

    // One string per page, which is what page citations need.
    const { text } = await extractText(pdf, { mergePages: false });
    return text.map(tidy);
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export async function extractDocument(file: { buffer: Buffer; mimetype: string }): Promise<DocumentText> {
  let result: DocumentText;

  if (looksLikePdf(file.buffer)) {
    result = { pages: await extractPdfPages(file.buffer), mimeType: "application/pdf" };
  } else {
    const decoded = file.mimetype === "text/plain" ? decodeUtf8(file.buffer) : null;

    if (decoded === null) {
      throw new AppError(415, "UNSUPPORTED_FILE_TYPE", "Upload a PDF or a plain text (.txt) file");
    }

    result = { pages: [tidy(decoded)], mimeType: "text/plain" };
  }

  const length = result.pages.reduce((total, page) => total + page.length, 0);

  if (length < LIMITS.MIN_DOCUMENT_CHARS) {
    if (result.mimeType === "application/pdf") {
      throw new AppError(
        422,
        "SCANNED_PDF",
        "No readable text was found. This looks like a scanned or image-only PDF.",
      );
    }
    throw new AppError(400, "VALIDATION_ERROR", "The file has too little text");
  }

  if (length > LIMITS.MAX_DOCUMENT_CHARS) {
    const max = LIMITS.MAX_DOCUMENT_CHARS.toLocaleString("en-US");
    throw new AppError(413, "INPUT_TOO_LONG", `The document has more than ${max} characters of text`);
  }

  return result;
}
