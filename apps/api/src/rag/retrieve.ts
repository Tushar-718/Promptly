import { sql } from "drizzle-orm";

import { db } from "../db/client.js";

export const TOP_K = 5;

export type RetrievedChunk = {
  chunkIndex: number;
  content: string;
  pageStart: number;
  pageEnd: number;
  // Cosine distance: 0 means the same direction, larger means less similar.
  distance: number;
};

// The nearest chunks of ONE document that belongs to this user.
//
// "AS MATERIALIZED" makes Postgres filter first and sort afterwards, comparing against every chunk of the
// document. Without it, Postgres may use the HNSW index, which picks the nearest chunks of ALL documents and
// filters afterwards, so it can return too few results or none. One document has a few hundred chunks at most,
// so the exact search is fast and never misses.
export async function retrieveChunks(
  userId: string,
  documentId: string,
  queryVector: number[],
): Promise<RetrievedChunk[]> {
  const result = await db.execute<RetrievedChunk>(sql`
    WITH own_chunks AS MATERIALIZED (
      SELECT chunk_index, content, page_start, page_end, embedding
      FROM document_chunks
      WHERE document_id = ${documentId} AND user_id = ${userId}
    )
    SELECT
      chunk_index AS "chunkIndex",
      content,
      page_start AS "pageStart",
      page_end AS "pageEnd",
      embedding <=> ${JSON.stringify(queryVector)}::vector AS distance
    FROM own_chunks
    ORDER BY distance
    LIMIT ${TOP_K}
  `);

  return result.rows;
}
