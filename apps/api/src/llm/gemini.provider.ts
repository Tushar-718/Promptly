import { GoogleGenAI } from "@google/genai";

import { env } from "../config/env.js";
import type { LLMProvider } from "./types.js";

// Create the client once, not on every request.
const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
});

export const geminiProvider: LLMProvider = {
  async generate(request) {
    const response = await ai.models.generateContent({
      model: env.LLM_MODEL,

      contents: request.messages.map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content }],
      })),

      config: {
        systemInstruction: request.system,
        temperature: request.temperature,
        maxOutputTokens: request.maxOutputTokens,
        abortSignal: AbortSignal.timeout(60_000),
      },
    });

    const text = response.text;

    if (!text) {
      throw new Error("Gemini returned an empty response");
    }

    const usage = response.usageMetadata;

    const inputTokens = usage?.promptTokenCount ?? 0;

    const outputTokens = (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0);

    return {
      text,
      usage: {
        inputTokens,
        outputTokens,
      },
      finishReason: String(response.candidates?.[0]?.finishReason ?? "UNKNOWN"),
      model: response.modelVersion ?? env.LLM_MODEL,
    };
  },
};
