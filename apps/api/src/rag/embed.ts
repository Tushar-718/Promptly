import { llm } from "../llm/index.js";
import { AppError } from "../lib/errors.js";
import { createPacer } from "./pacer.js";

const BATCH_SIZE = 30;
const ATTEMPTS_PER_BATCH = 3;
const RETRY_WAIT_MS = 60_000;

// The free limits are 100 texts and 30,000 tokens a minute. Stay below them, leaving room for questions.
// One pacer for the whole process, because all documents share the same quota.
const reserve = createPacer({ maxItems: 90, maxTokens: 27_000, windowMs: 60_000 });

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Roughly four characters per token for English. Hindi uses more, which the retry below absorbs.
const estimateTokens = (texts: string[]) => Math.ceil(texts.reduce((total, text) => total + text.length, 0) / 4);

async function embedBatch(batch: string[]): Promise<number[][]> {
  for (let attempt = 1; ; attempt++) {
    await reserve(batch.length, estimateTokens(batch));

    try {
      return await llm.embed(batch, "document");
    } catch (error) {
      // Only a rate limit is worth waiting for. The pacer is a guess; Google's answer is the truth.
      const rateLimited = error instanceof AppError && error.code === "LLM_RATE_LIMITED";

      if (!rateLimited || attempt >= ATTEMPTS_PER_BATCH) {
        throw error;
      }

      await sleep(RETRY_WAIT_MS);
    }
  }
}

// Returns one vector per text, in the same order. Large documents take minutes, by design.
export async function embedChunks(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];

  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    vectors.push(...(await embedBatch(texts.slice(start, start + BATCH_SIZE))));
  }

  return vectors;
}
