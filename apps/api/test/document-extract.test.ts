import { describe, expect, it } from "vitest";
import { LIMITS } from "@promptly/shared";
import { extractDocument } from "../src/rag/extract.js";

const textFile = (content: string) => ({ buffer: Buffer.from(content), mimetype: "text/plain" });

describe("extractDocument", () => {
  it("reads a text file as one page", async () => {
    const result = await extractDocument(textFile("Refunds take five days.\r\n".repeat(20)));

    expect(result.mimeType).toBe("text/plain");
    expect(result.pages).toHaveLength(1);
    expect(result.pages[0]).not.toContain("\r");
  });

  it("rejects other file types, even when they claim to be text", async () => {
    await expect(
      extractDocument({ buffer: Buffer.from([0x50, 0x4b, 0, 1]), mimetype: "text/plain" }),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_FILE_TYPE" });
    await expect(extractDocument({ buffer: Buffer.from("hello"), mimetype: "image/png" })).rejects.toMatchObject({
      code: "UNSUPPORTED_FILE_TYPE",
    });
  });

  it("rejects a damaged PDF", async () => {
    await expect(
      extractDocument({ buffer: Buffer.from("%PDF-1.7 nonsense"), mimetype: "application/pdf" }),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_FILE_TYPE" });
  });

  it("rejects too little and too much text", async () => {
    await expect(extractDocument(textFile("short"))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(extractDocument(textFile("a".repeat(LIMITS.MAX_DOCUMENT_CHARS + 1)))).rejects.toMatchObject({
      code: "INPUT_TOO_LONG",
    });
  });
});
