import { and, eq } from "drizzle-orm";

import { db } from "../../db/client.js";
import { documentChunks, documents } from "../../db/schema/documents.js";
import { AppError } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import { chunkPages } from "../../rag/chunk.js";
import { embedChunks } from "../../rag/embed.js";

// These are shown to the user, so they contain no internal details.
const FAILED_BUSY = "The AI service is busy or today's free quota is used up. Delete this document and try later.";
const FAILED_OTHER = "This document could not be processed. Delete it and try again.";
const FAILED_RESTART = "Processing was interrupted by a server restart. Delete this document and upload it again.";

// A queue of one inside this process: documents are processed one after another.
let queue: Promise<void> = Promise.resolve();

export function enqueueDocument(documentId: string, userId: string): void {
  // processDocument never rejects, so one bad document cannot stop the queue.
  queue = queue.then(() => processDocument(documentId, userId));
}

async function processDocument(documentId: string, userId: string): Promise<void> {
  const startedAt = Date.now();
  const owned = and(eq(documents.id, documentId), eq(documents.userId, userId));
  const stillProcessing = and(owned, eq(documents.status, "processing"));

  try {
    const [document] = await db.select({ pages: documents.pages }).from(documents).where(stillProcessing);

    if (!document) return; // deleted while it was waiting in the queue

    const chunks = chunkPages(document.pages);
    const vectors = await embedChunks(chunks.map((chunk) => chunk.content));

    // All or nothing: a document is never "ready" with only some of its chunks.
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(documents)
        .set({ status: "ready", chunkCount: chunks.length })
        .where(stillProcessing)
        .returning({ id: documents.id });

      if (!updated) return; // deleted while it was being embedded

      await tx.insert(documentChunks).values(
        chunks.map((chunk, i) => ({
          documentId,
          userId,
          chunkIndex: chunk.index,
          content: chunk.content,
          pageStart: chunk.pageStart,
          pageEnd: chunk.pageEnd,
          embedding: vectors[i]!,
        })),
      );
    });

    logger.info({ documentId, chunkCount: chunks.length, durationMs: Date.now() - startedAt }, "Document processed");
  } catch (err) {
    logger.error({ err, documentId }, "Document processing failed");

    const busy = err instanceof AppError && err.code === "LLM_RATE_LIMITED";

    try {
      await db
        .update(documents)
        .set({ status: "failed", error: busy ? FAILED_BUSY : FAILED_OTHER })
        .where(stillProcessing);
    } catch (updateError) {
      logger.error({ err: updateError, documentId }, "Could not mark the document as failed");
    }
  }
}

// Called once at startup. The queue lives in memory, so anything still "processing" has no one working on it.
// This covers all users on purpose, and is only right while there is a single server instance.
export async function failInterruptedDocuments(): Promise<void> {
  const rows = await db
    .update(documents)
    .set({ status: "failed", error: FAILED_RESTART })
    .where(eq(documents.status, "processing"))
    .returning({ id: documents.id });

  if (rows.length > 0) {
    logger.warn({ count: rows.length }, "Marked interrupted documents as failed");
  }
}
