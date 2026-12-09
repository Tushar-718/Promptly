import { and, count, desc, eq } from "drizzle-orm";
import { LIMITS } from "@promptly/shared";

import { db } from "../../db/client.js";
import { documents } from "../../db/schema/documents.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../lib/errors.js";
import { extractDocument } from "../../rag/extract.js";
import { enqueueDocument } from "./ingest.service.js";

// The fields a client may see. Never "pages": that is the full text of the document.
const documentColumns = {
  id: documents.id,
  filename: documents.filename,
  status: documents.status,
  error: documents.error,
  pageCount: documents.pageCount,
  chunkCount: documents.chunkCount,
  sizeBytes: documents.sizeBytes,
  createdAt: documents.createdAt,
};

type UploadedDocument = { buffer: Buffer; mimetype: string; originalname: string; size: number };

// The name comes from the client: remove control characters and keep it short.
const safeFilename = (name: string) =>
  name
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, 200)
    .toWellFormed();

export async function createDocument(userId: string, file: UploadedDocument) {
  const { pages, mimeType } = await extractDocument(file);

  const document = await db.transaction(async (tx) => {
    // Lock this user's row, so two uploads at the same moment cannot both pass the count.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("no key update");

    const [existing] = await tx.select({ total: count() }).from(documents).where(eq(documents.userId, userId));

    if ((existing?.total ?? 0) >= LIMITS.MAX_DOCUMENTS_PER_USER) {
      throw new AppError(
        422,
        "DOCUMENT_LIMIT_REACHED",
        `You can keep at most ${LIMITS.MAX_DOCUMENTS_PER_USER} documents. Delete one first.`,
      );
    }

    const [created] = await tx
      .insert(documents)
      .values({
        userId,
        filename: safeFilename(file.originalname),
        mimeType,
        sizeBytes: file.size,
        pageCount: pages.length,
        pages,
      })
      .returning(documentColumns);

    if (!created) {
      throw new Error("Document could not be saved");
    }

    return created;
  });

  // Only after the transaction has committed, so the background job can see the row.
  enqueueDocument(document.id, userId);

  return document;
}

export async function listDocuments(userId: string) {
  return db
    .select(documentColumns)
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(desc(documents.createdAt));
}

export async function getDocument(userId: string, documentId: string) {
  const [document] = await db
    .select(documentColumns)
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)));

  // Someone else's document looks exactly like a missing one.
  if (!document) {
    throw new AppError(404, "NOT_FOUND", "Document not found");
  }

  return document;
}

export async function deleteDocument(userId: string, documentId: string) {
  // The chunks go with it (ON DELETE CASCADE). A document still being processed is simply abandoned by the queue.
  const deleted = await db
    .delete(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
    .returning({ id: documents.id });

  if (deleted.length === 0) {
    throw new AppError(404, "NOT_FOUND", "Document not found");
  }
}
