// Must match the vector(768) column in db/schema/documents.ts.
export const EMBEDDING_DIMENSIONS = 768;

// One request to the embedding API carries at most this many texts.
export const MAX_EMBEDDING_BATCH = 50;

export type EmbeddingKind = "document" | "query";

// gemini-embedding-2 has no taskType setting: the task is written into the text itself.
// Stored chunks and questions get different prefixes, so a question lands near the text that answers it.
export function formatEmbeddingInput(text: string, kind: EmbeddingKind): string {
  if (kind === "query") {
    return `task: question answering | query: ${text}`;
  }

  return `title: none | text: ${text}`;
}
