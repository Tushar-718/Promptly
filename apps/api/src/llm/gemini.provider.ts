import { GoogleGenAI, ApiError } from "@google/genai";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { z } from "zod";

import { env } from "../config/env.js";
import type { GenerateRequest, GenerateResult, GenerateJsonResult, LLMProvider } from "./types.js";

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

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

// TEMPORARY diagnostic: remove after the FAILED_PRECONDITION cause is known.
function preconditionMessage(error: ApiError) {
  try {
    const body = JSON.parse(error.message) as { error?: { status?: unknown; message?: unknown } };

    if (body.error?.status === "FAILED_PRECONDITION" && typeof body.error.message === "string") {
      return { googleMessage: body.error.message.slice(0, 200) };
    }
  } catch {
    // Not JSON: nothing to add.
  }

  return {};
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
        ...preconditionMessage(error),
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

        httpOptions: {
          retryOptions: {
            attempts: 3,
            httpStatusCodes: [429, 503],
          },
        },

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

export const geminiProvider: LLMProvider = {
  async generate(request) {
    return generateContent(request);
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
