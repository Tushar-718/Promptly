// Sizes are in characters. See implementation.md §8.7.
export const CHUNK_SIZE = 1200;
export const CHUNK_OVERLAP = 200;

// A cut is only looked for in the second half of a chunk, so chunks never become tiny.
const MIN_CHUNK_SIZE = CHUNK_SIZE / 2;

export type Chunk = {
  index: number;
  content: string;
  pageStart: number;
  pageEnd: number;
};

// Places where text may be cut, best first: paragraph, sentence (including the Hindi danda), line, word.
const BREAKS = [/\n\n/g, /[.!?।]["'”’)\]]?\s/g, /\n/g, /\s/g];

function findEnd(text: string, start: number): number {
  const limit = start + CHUNK_SIZE;

  if (limit >= text.length) {
    return text.length;
  }

  const searchFrom = start + MIN_CHUNK_SIZE;
  const searchArea = text.slice(searchFrom, limit);

  for (const pattern of BREAKS) {
    const last = [...searchArea.matchAll(pattern)].at(-1);

    if (last) {
      return searchFrom + last.index + last[0].length;
    }
  }

  // No space at all. Cut at the limit, but not through the middle of an emoji (two code units).
  const code = text.charCodeAt(limit - 1);
  return code >= 0xd800 && code <= 0xdbff ? limit - 1 : limit;
}

// The next chunk repeats the end of this one, starting at a sentence if possible, else at a word.
function findNextStart(text: string, end: number): number {
  const from = end - CHUNK_OVERLAP;
  const overlap = text.slice(from, end);
  const match = /(?:[.!?।]["'”’)\]]?\s+|\n+)(?=\S)/.exec(overlap) ?? /\s+(?=\S)/.exec(overlap);

  if (match) {
    return from + match.index + match[0].length;
  }

  const code = text.charCodeAt(from);
  return code >= 0xdc00 && code <= 0xdfff ? from + 1 : from;
}

// pages[0] is page 1. Blank pages are skipped but still counted, so page numbers stay true.
export function chunkPages(pages: string[]): Chunk[] {
  let text = "";
  const pageStarts: { page: number; offset: number }[] = [];

  pages.forEach((pageText, i) => {
    const trimmed = pageText.trim();
    if (!trimmed) return;

    // One newline, not a blank line: a sentence that runs onto the next page should stay together.
    if (text) text += "\n";
    pageStarts.push({ page: i + 1, offset: text.length });
    text += trimmed;
  });

  const pageAt = (offset: number) => pageStarts.findLast((entry) => entry.offset <= offset)?.page ?? 1;

  const chunks: Chunk[] = [];
  let start = 0;

  while (start < text.length) {
    const end = findEnd(text, start);
    const raw = text.slice(start, end);
    const content = raw.trim();

    if (content) {
      const first = start + (raw.length - raw.trimStart().length);

      chunks.push({
        index: chunks.length,
        content,
        pageStart: pageAt(first),
        pageEnd: pageAt(first + content.length - 1),
      });
    }

    if (end >= text.length) break;
    start = findNextStart(text, end);
  }

  return chunks;
}
