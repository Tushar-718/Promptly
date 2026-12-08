import { count, eq } from "drizzle-orm";
import { LIMITS } from "@promptly/shared";

import { db } from "../../db/client.js";
import { documents } from "../../db/schema/documents.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../lib/errors.js";
import { extractDocument } from "../../rag/extract.js";
import { enqueueDocument } from "./ingest.service.js";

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
      .returning({
        id: documents.id,
        filename: documents.filename,
        status: documents.status,
        pageCount: documents.pageCount,
        createdAt: documents.createdAt,
      });

    if (!created) {
      throw new Error("Document could not be saved");
    }

    return created;
  });

  // Only after the transaction has committed, so the background job can see the row.
  enqueueDocument(document.id, userId);

  return document;
}
