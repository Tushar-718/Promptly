import { z } from "zod";

import { LIMITS } from "../constants.ts";

export const documentIdParamsSchema = z.object({ id: z.uuid() });

export const askDocumentSchema = z.object({
  question: z
    .string()
    .trim()
    .min(LIMITS.MIN_QUESTION_CHARS, "The question is too short")
    .max(LIMITS.MAX_QUESTION_CHARS, `The question can have at most ${LIMITS.MAX_QUESTION_CHARS} characters`),
});

export type AskDocumentInput = z.infer<typeof askDocumentSchema>;
