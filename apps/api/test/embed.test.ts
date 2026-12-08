import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real provider needs an API key. Fake timers let a minute of waiting take no time.
const embed = vi.fn();
vi.mock("../src/llm/index.js", () => ({ llm: { embed } }));

const vectorsFor = async (texts: string[]) => texts.map((text) => [Number(text)]);
const numbered = (count: number) => Array.from({ length: count }, (_, i) => String(i));

async function load() {
  vi.resetModules(); // a fresh pacer for each test
  return import("../src/rag/embed.js");
}

beforeEach(() => {
  vi.useFakeTimers();
  embed.mockReset().mockImplementation(vectorsFor);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("embedChunks", () => {
  it("keeps the order and pauses after 90 texts in a minute", async () => {
    const { embedChunks } = await load();
    const done = embedChunks(numbered(100));

    await vi.advanceTimersByTimeAsync(59_000);
    expect(embed).toHaveBeenCalledTimes(3);

    await vi.advanceTimersByTimeAsync(2_000);
    expect(embed).toHaveBeenCalledTimes(4);
    expect(await done).toEqual(numbered(100).map((text) => [Number(text)]));
  });

  it("waits and tries again when Google says it is rate limited", async () => {
    const { embedChunks } = await load();
    const { AppError: Fresh } = await import("../src/lib/errors.js");
    embed.mockRejectedValueOnce(new Fresh(503, "LLM_RATE_LIMITED", "busy"));

    const done = embedChunks(["1"]);
    await vi.advanceTimersByTimeAsync(61_000);

    expect(await done).toEqual([[1]]);
    expect(embed).toHaveBeenCalledTimes(2);
  });

  it("gives up after three rate-limited attempts", async () => {
    const { embedChunks } = await load();
    const { AppError: Fresh } = await import("../src/lib/errors.js");
    embed.mockRejectedValue(new Fresh(503, "LLM_RATE_LIMITED", "busy"));

    const result = expect(embedChunks(["1"])).rejects.toMatchObject({ code: "LLM_RATE_LIMITED" });
    await vi.advanceTimersByTimeAsync(180_000);

    await result;
    expect(embed).toHaveBeenCalledTimes(3);
  });

  it("does not retry other failures", async () => {
    const { embedChunks } = await load();
    embed.mockRejectedValue(new Error("broken"));

    await expect(embedChunks(["1"])).rejects.toThrow("broken");
    expect(embed).toHaveBeenCalledTimes(1);
  });
});
