export type LLMMessage = {
  role: "user" | "assistant";
  content: string;
};

export type GenerateRequest = {
  system: string;
  messages: LLMMessage[];
  temperature?: number;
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

export interface LLMProvider {
  generate(request: GenerateRequest): Promise<GenerateResult>;
}
