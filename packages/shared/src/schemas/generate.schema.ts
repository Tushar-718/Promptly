import { z } from "zod";

import { LIMITS, TONES, SUMMARY_LENGTHS, SUMMARY_FORMATS, LANGUAGES } from "../constants.js";

// Define input validation once.
const inputSchema = z.string().trim().min(1, "Input cannot be empty").max(LIMITS.MAX_INPUT_CHARS, "Input is too long");

export const generateSchema = z.discriminatedUnion("operation", [
  // Summarize
  z.object({
    operation: z.literal("summarize"),
    input: inputSchema,
    options: z.object({
      length: z.enum(SUMMARY_LENGTHS),
      format: z.enum(SUMMARY_FORMATS),
    }),
  }),

  // Rewrite
  z.object({
    operation: z.literal("rewrite"),
    input: inputSchema,
  }),

  // Change tone
  z.object({
    operation: z.literal("change_tone"),
    input: inputSchema,
    options: z.object({
      tone: z.enum(TONES),
    }),
  }),

  // Translate
  z.object({
    operation: z.literal("translate"),
    input: inputSchema,
    options: z.object({
      targetLanguage: z.enum(LANGUAGES),
    }),
  }),

  // Fix grammar
  z.object({
    operation: z.literal("fix_grammar"),
    input: inputSchema,
  }),
]);

export type GenerateInput = z.infer<typeof generateSchema>;
