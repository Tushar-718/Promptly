// Helpers for uploaded files, used by resume review and document Q&A.

// The client-supplied mimetype can be faked, so the file's own bytes decide.
export function looksLikePdf(buffer: Buffer) {
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

export function decodeUtf8(buffer: Buffer): string | null {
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
