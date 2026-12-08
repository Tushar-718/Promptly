import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../db/client.js";
import { documents } from "../../db/schema/documents.js";
import { AppError } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import { llm } from "../../llm/index.js";
import { buildRagPrompt } from "../../llm/prompts/rag-prompt.js";
import { retrieveChunks } from "../../rag/retrieve.js";
import { checkCitations } from "./citations.js";

export const NOT_FOUND_ANSWER = "I couldn't find that in this document.";

const answerSchema = z.object({
  answerFound: z.boolean(),
  answer: z.string().trim().max(4000),
});

export async function askDocument(userId: string, documentId: string, question: string) {
  const [document] = await db
    .select({ status: documents.status })
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)));

  // Someone else's document looks exactly like a missing one.
  if (!document) {
    throw new AppError(404, "NOT_FOUND", "Document not found");
  }

  if (document.status !== "ready") {
    const message =
      document.status === "processing"
        ? "This document is still being processed"
        : "This document could not be processed";
    throw new AppError(409, "CONFLICT", message);
  }

  // 1. Retrieval: turn the question into a vector and find the closest chunks.
  const [queryVector] = await llm.embed([question], "query");
  const chunks = await retrieveChunks(userId, documentId, queryVector!);

  // 2. Generation: the model sees only those chunks, numbered.
  const { system, userMessage } = buildRagPrompt(question, chunks);
  const result = await llm.generateJson(
    { system, messages: [{ role: "user", content: userMessage }], maxOutputTokens: 4000 },
    answerSchema,
  );

  const found = result.data.answerFound && result.data.answer !== "";
  const { answer, cited } = found
    ? checkCitations(result.data.answer, chunks.length)
    : { answer: NOT_FOUND_ANSWER, cited: [] };

  // Numbers only: never the question, the document text or the answer.
  logger.info(
    {
      userId,
      documentId,
      questionLength: question.length,
      retrieved: chunks.map((chunk) => ({ chunk: chunk.chunkIndex, distance: Number(chunk.distance.toFixed(3)) })),
      found,
      citedCount: cited.length,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      model: result.model,
    },
    "Document question answered",
  );

  return {
    found,
    answer,
    // Only the sources the answer cites, with their full text so a reader can check the claim.
    sources: cited.map((n) => {
      const chunk = chunks[n - 1]!;
      return { n, pageStart: chunk.pageStart, pageEnd: chunk.pageEnd, text: chunk.content };
    }),
  };
}
