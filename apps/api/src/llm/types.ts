import type { z } from "zod";
import type { EmbeddingKind } from "./embedding-input.js";

export type LLMMessage = {
  role: "user" | "assistant";
  content: string;
};

export type GenerateRequest = {
  system: string;
  messages: LLMMessage[];
  maxOutputTokens?: number;
};

export type GenerateResult = {
  text: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
  finishReason: string;
  model: string;
};

export type GenerateJsonResult<T> = Omit<GenerateResult, "text"> & {
  data: T;
};

export interface LLMProvider {
  generate(request: GenerateRequest): Promise<GenerateResult>;

  generateJson<T>(request: GenerateRequest, schema: z.ZodType<T>): Promise<GenerateJsonResult<T>>;

  // Returns one vector per text, in the same order.
  embed(texts: string[], kind: EmbeddingKind): Promise<number[][]>;
}
