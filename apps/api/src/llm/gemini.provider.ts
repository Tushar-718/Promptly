import { GoogleGenAI, ApiError } from "@google/genai";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { z } from "zod";

import { env } from "../config/env.js";
import { EMBEDDING_DIMENSIONS, MAX_EMBEDDING_BATCH, formatEmbeddingInput } from "./embedding-input.js";
import type { EmbeddingKind } from "./embedding-input.js";
import type { GenerateRequest, GenerateResult, GenerateJsonResult, LLMProvider } from "./types.js";

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

// The SDK does not retry unless asked to.
const retryOptions = { attempts: 3, httpStatusCodes: [429, 503] };

// Google's error body is JSON. Only its fixed upper-case labels are logged, never the free-text message.
function googleErrorLabels(error: ApiError) {
  try {
    const body = JSON.parse(error.message) as { error?: { status?: unknown; details?: { reason?: unknown }[] } };
    const label = (value: unknown) => (typeof value === "string" && /^[A-Z_]{1,60}$/.test(value) ? value : undefined);

    return {
      googleStatus: label(body.error?.status),
      reason: label(body.error?.details?.find((detail) => label(detail.reason))?.reason),
    };
  } catch {
    return {};
  }
}

function handleProviderError(error: unknown): never {
  if (error instanceof ApiError) {
    const status = error.status;

    logger.warn(
      {
        provider: "gemini",
        status,
        errorName: error.name,
        ...googleErrorLabels(error),
      },
      "Gemini provider request failed",
    );

    if (status === 429) {
      throw new AppError(503, "LLM_RATE_LIMITED", "The AI service is busy. Please try again later.");
    }

    if (status >= 500) {
      throw new AppError(503, "LLM_UNAVAILABLE", "The AI service is temporarily unavailable. Please try again later.");
    }

    throw new Error("AI provider request failed");
  }

  // Network failures and abort/timeout errors generally have no HTTP status.
  logger.warn(
    {
      provider: "gemini",
      errorName: error instanceof Error ? error.name : "UnknownError",
    },
    "Gemini provider connection failed",
  );

  throw new AppError(503, "LLM_UNAVAILABLE", "The AI service is temporarily unavailable. Please try again later.");
}

async function generateContent(request: GenerateRequest, schema?: z.ZodType): Promise<GenerateResult> {
  let response;

  try {
    response = await ai.models.generateContent({
      model: env.LLM_MODEL,
      contents: request.messages.map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content }],
      })),
      config: {
        systemInstruction: request.system,
        maxOutputTokens: request.maxOutputTokens,
        abortSignal: AbortSignal.timeout(60_000),

        httpOptions: { retryOptions },

        ...(schema
          ? {
              responseMimeType: "application/json",
              responseJsonSchema: z.toJSONSchema(schema),
            }
          : {}),
      },
    });
  } catch (error) {
    handleProviderError(error);
  }

  const finishReason = String(response.candidates?.[0]?.finishReason ?? "UNKNOWN");

  // Truncated output is an error for text and JSON alike.
  // Checked before the empty-text check, so the log names the real cause.
  if (finishReason === "MAX_TOKENS") {
    throw new Error("Gemini response was truncated");
  }

  const text = response.text;

  if (!text) {
    throw new Error("Gemini returned an empty response");
  }

  const usage = response.usageMetadata;

  return {
    text,
    usage: {
      inputTokens: usage?.promptTokenCount ?? 0,
      outputTokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
    },
    finishReason,
    model: response.modelVersion ?? env.LLM_MODEL,
  };
}

async function embedTexts(texts: string[], kind: EmbeddingKind): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  // A programming error, not a user error: the caller must split its work into batches.
  if (texts.length > MAX_EMBEDDING_BATCH) {
    throw new Error("Too many texts in one embedding request");
  }

  let response;

  try {
    response = await ai.models.embedContent({
      model: env.EMBEDDING_MODEL,
      // One Content object per text. A plain string array would return ONE combined vector.
      contents: texts.map((text) => ({ parts: [{ text: formatEmbeddingInput(text, kind) }] })),
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
        abortSignal: AbortSignal.timeout(60_000),
        httpOptions: { retryOptions },
      },
    });
  } catch (error) {
    handleProviderError(error);
  }

  const vectors = (response.embeddings ?? []).map((embedding) => embedding.values ?? []);

  // A missing or misaligned vector would attach one chunk's meaning to another, so fail instead.
  if (vectors.length !== texts.length || vectors.some((vector) => vector.length !== EMBEDDING_DIMENSIONS)) {
    throw new Error("Gemini returned unexpected embeddings");
  }

  return vectors;
}

export const geminiProvider: LLMProvider = {
  async generate(request) {
    return generateContent(request);
  },

  async embed(texts, kind) {
    return embedTexts(texts, kind);
  },

  async generateJson<T>(request: GenerateRequest, schema: z.ZodType<T>): Promise<GenerateJsonResult<T>> {
    const result = await generateContent(request, schema);

    let data: T;

    try {
      const parsed: unknown = JSON.parse(result.text);
      data = schema.parse(parsed);
    } catch {
      // Do not attach the original error or response text.
      throw new Error("Gemini returned invalid structured output");
    }

    return {
      data,
      usage: result.usage,
      finishReason: result.finishReason,
      model: result.model,
    };
  },
};
