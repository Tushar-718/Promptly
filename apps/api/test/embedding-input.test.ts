import { describe, expect, it } from "vitest";
import { formatEmbeddingInput } from "../src/llm/embedding-input.js";

describe("formatEmbeddingInput", () => {
  it("formats a stored chunk as a document", () => {
    expect(formatEmbeddingInput("Refunds take 5 days.", "document")).toBe("title: none | text: Refunds take 5 days.");
  });

  it("formats a question as a query", () => {
    expect(formatEmbeddingInput("How long do refunds take?", "query")).toBe(
      "task: question answering | query: How long do refunds take?",
    );
  });
});
