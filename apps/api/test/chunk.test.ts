import { describe, expect, it } from "vitest";
import { CHUNK_OVERLAP, CHUNK_SIZE, chunkPages } from "../src/rag/chunk.js";

// Numbered sentences make it easy to see what was lost, repeated or cut.
const sentences = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => `Sentence number ${from + i} talks about the refund policy.`);

describe("chunkPages", () => {
  it("returns nothing for empty input", () => {
    expect(chunkPages([])).toEqual([]);
    expect(chunkPages(["", "  \n "])).toEqual([]);
  });

  it("keeps a short document as one chunk", () => {
    expect(chunkPages(["Hello world."])).toEqual([{ index: 0, content: "Hello world.", pageStart: 1, pageEnd: 1 }]);
  });

  it("never exceeds the chunk size and numbers the chunks in order", () => {
    const chunks = chunkPages([sentences(1, 200).join(" ")]);

    expect(chunks.length).toBeGreaterThan(5);
    expect(chunks.every((chunk) => chunk.content.length <= CHUNK_SIZE)).toBe(true);
    expect(chunks.map((chunk) => chunk.index)).toEqual(chunks.map((_, i) => i));
  });

  it("keeps every sentence whole in at least one chunk", () => {
    const all = sentences(1, 200);
    const chunks = chunkPages([all.join(" ")]);

    expect(all.filter((sentence) => !chunks.some((chunk) => chunk.content.includes(sentence)))).toEqual([]);
  });

  it("starts and ends chunks at sentence boundaries", () => {
    const chunks = chunkPages([sentences(1, 200).join(" ")]);

    expect(chunks.every((chunk) => chunk.content.startsWith("Sentence") && chunk.content.endsWith("."))).toBe(true);
  });

  it("repeats the end of one chunk at the start of the next", () => {
    const [first, second] = chunkPages([sentences(1, 100).join(" ")]);
    const repeated = second!.content.slice(0, second!.content.indexOf(".") + 1);

    expect(first!.content).toContain(repeated);
    expect(repeated.length).toBeLessThanOrEqual(CHUNK_OVERLAP);
  });

  it("records the pages each chunk comes from, counting blank pages", () => {
    const chunks = chunkPages([sentences(1, 15).join(" "), "", sentences(100, 40).join(" ")]);
    const first = chunks[0]!;
    const last = chunks.at(-1)!;

    expect([first.pageStart, first.pageEnd]).toEqual([1, 3]);
    expect([last.pageStart, last.pageEnd]).toEqual([3, 3]);
    expect(chunks.some((chunk) => chunk.pageStart === 2 || chunk.pageEnd === 2)).toBe(false);
  });

  it("splits Hindi text at the danda", () => {
    const chunks = chunkPages(["यह धन वापसी की नीति के बारे में एक वाक्य है। ".repeat(100)]);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.content.endsWith("।"))).toBe(true);
  });

  it("still finishes on text with no spaces, without breaking emoji", () => {
    const chunks = chunkPages(["a" + "😀".repeat(2000)]);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.content.length <= CHUNK_SIZE && chunk.content.isWellFormed())).toBe(true);
  });
});
