import { describe, expect, it } from "vitest";

import { AppError } from "../src/lib/errors.js";
import { cleanText, extractResumeText } from "../src/modules/resume/extract.service.js";

// Builds a tiny but valid PDF. Each page can hold lines of text (or nothing).
function buildPdf(pages: string[][]): Buffer {
  const objects: string[] = [];
  const pageIds = pages.map((_, i) => 4 + i * 2);

  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";

  pages.forEach((lines, i) => {
    const pageId = 4 + i * 2;
    const contentId = pageId + 1;
    const stream = lines.length ? `BT /F1 12 Tf 14 TL 50 750 Td ${lines.map((l) => `(${l}) Tj T*`).join(" ")} ET` : "";
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  return Buffer.from(out, "latin1");
}

const file = (buffer: Buffer, mimetype: string) => ({ buffer, mimetype });
const longLine = "Experienced software engineer with five years building web applications and APIs for growing teams";

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AppError) return error.code;
    throw error;
  }
  return null;
}

describe("cleanText", () => {
  it("normalizes line endings, spaces and blank lines", () => {
    expect(cleanText("a\r\nb  \t c\n\n\n\n d \n")).toBe("a\nb c\n\nd");
  });

  it("turns non-breaking spaces into normal spaces", () => {
    expect(cleanText("a\u00A0\u00A0b")).toBe("a b");
  });

  it("removes control characters", () => {
    expect(cleanText("a\u0000b\u0007c")).toBe("abc");
  });
  it("turns symbol-font bullets from Word into normal bullets", () => {
    expect(cleanText("\uF0B7 Built things\n\uF0A7 Led a team")).toBe("• Built things\n• Led a team");
  });
});

describe("extractResumeText", () => {
  it("reads the text of a PDF and counts pages", async () => {
    const pdf = buildPdf([[longLine, longLine, longLine]]);
    const result = await extractResumeText(file(pdf, "application/pdf"));

    expect(result.pageCount).toBe(1);
    expect(result.text).toContain("Experienced software engineer");
  });

  it("decides by content, not by the declared type", async () => {
    const pdf = buildPdf([[longLine, longLine, longLine]]);
    const result = await extractResumeText(file(pdf, "application/octet-stream"));

    expect(result.text).toContain("software engineer");
  });

  it("rejects a PDF with no text as scanned", async () => {
    const pdf = buildPdf([[]]);

    expect(await codeOf(extractResumeText(file(pdf, "application/pdf")))).toBe("SCANNED_PDF");
  });

  it("rejects a PDF with too many pages", async () => {
    const pdf = buildPdf(Array.from({ length: 6 }, () => [longLine]));

    expect(await codeOf(extractResumeText(file(pdf, "application/pdf")))).toBe("INPUT_TOO_LONG");
  });

  it("rejects bytes that only claim to be a PDF", async () => {
    const fake = Buffer.from("MZ this is not a pdf at all, it is an executable");

    expect(await codeOf(extractResumeText(file(fake, "application/pdf")))).toBe("UNSUPPORTED_FILE_TYPE");
  });

  it("rejects a damaged PDF", async () => {
    const broken = Buffer.from("%PDF-1.4\nthis is not a real document\n%%EOF");

    expect(await codeOf(extractResumeText(file(broken, "application/pdf")))).toBe("UNSUPPORTED_FILE_TYPE");
  });

  it("accepts plain text", async () => {
    const text = Buffer.from(`${longLine}\n${longLine}\n${longLine}`);
    const result = await extractResumeText(file(text, "text/plain"));

    expect(result.pageCount).toBe(1);
    expect(result.text).toContain("five years");
  });

  it("rejects binary data sent as text/plain", async () => {
    const binary = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0x02]);

    expect(await codeOf(extractResumeText(file(binary, "text/plain")))).toBe("UNSUPPORTED_FILE_TYPE");
  });

  it("rejects other file types", async () => {
    const zip = Buffer.from("PK\u0003\u0004 not a resume");

    expect(await codeOf(extractResumeText(file(zip, "application/zip")))).toBe("UNSUPPORTED_FILE_TYPE");
  });

  it("rejects text that is too short", async () => {
    expect(await codeOf(extractResumeText(file(Buffer.from("hi"), "text/plain")))).toBe("VALIDATION_ERROR");
  });

  it("rejects text that is too long", async () => {
    const huge = Buffer.from(`${longLine}\n`.repeat(200));

    expect(await codeOf(extractResumeText(file(huge, "text/plain")))).toBe("INPUT_TOO_LONG");
  });
});
