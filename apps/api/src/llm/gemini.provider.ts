import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

import { env } from "../config/env.js";
import type { GenerateRequest, GenerateResult, GenerateJsonResult, LLMProvider } from "./types.js";

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

async function generateContent(request: GenerateRequest, schema?: z.ZodType): Promise<GenerateResult> {
  const response = await ai.models.generateContent({
    model: env.LLM_MODEL,
    contents: request.messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    config: {
      systemInstruction: request.system,
      maxOutputTokens: request.maxOutputTokens,
      abortSignal: AbortSignal.timeout(60_000),

      ...(schema
        ? {
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(schema),
          }
        : {}),
    },
  });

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
    finishReason: String(response.candidates?.[0]?.finishReason ?? "UNKNOWN"),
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
