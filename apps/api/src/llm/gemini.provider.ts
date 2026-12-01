import { GoogleGenAI, ApiError } from "@google/genai";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { z } from "zod";

import { env } from "../config/env.js";
import type { GenerateRequest, GenerateResult, GenerateJsonResult, LLMProvider } from "./types.js";

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

function handleProviderError(error: unknown): never {
  if (error instanceof ApiError) {
    const status = error.status;

    logger.warn(
      {
        provider: "gemini",
        status,
        errorName: error.name,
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

  // Check truncation before checking empty text.
  if (finishReason === "MAX_TOKENS") {
    throw new Error("AI response exceeded the output token limit");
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

    // A truncated response should not be treated as complete JSON.
    if (result.finishReason === "MAX_TOKENS") {
      throw new Error("Gemini structured response was truncated");
    }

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
