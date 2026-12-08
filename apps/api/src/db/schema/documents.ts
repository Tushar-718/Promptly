import { index, integer, jsonb, pgEnum, pgTable, text, timestamp, unique, uuid, vector } from "drizzle-orm/pg-core";
import { users } from "./users.js";

export const documentStatus = pgEnum("document_status", ["processing", "ready", "failed"]);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    pageCount: integer("page_count").notNull(),
    // The text of each page, kept so the document can be re-chunked later without the original file.
    pages: jsonb("pages").$type<string[]>().notNull(),
    status: documentStatus("status").notNull().default("processing"),
    // A message that is safe to show the user when status is "failed".
    error: text("error"),
    chunkCount: integer("chunk_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("documents_user_id_idx").on(table.userId)],
);

export const documentChunks = pgTable(
  "document_chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    // Repeated from the document so every search can filter by owner without a join.
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    pageStart: integer("page_start").notNull(),
    pageEnd: integer("page_end").notNull(),
    // 768 numbers: the meaning of this chunk, as produced by the embedding model.
    embedding: vector("embedding", { dimensions: 768 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // A retry that re-inserts the same chunk fails loudly instead of creating duplicates.
    unique("document_chunks_document_id_chunk_index_unique").on(table.documentId, table.chunkIndex),
    index("document_chunks_document_id_idx").on(table.documentId),
    // The vector index: finds the nearest chunks without comparing against every row.
    index("document_chunks_embedding_hnsw_idx").using("hnsw", table.embedding.op("vector_cosine_ops")),
  ],
);
