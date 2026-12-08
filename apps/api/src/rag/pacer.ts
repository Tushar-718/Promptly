type PacerOptions = { maxItems: number; maxTokens: number; windowMs: number };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// A sliding window: waits until sending this much would stay within the limits of the last windowMs.
export function createPacer({ maxItems, maxTokens, windowMs }: PacerOptions) {
  let sent: { at: number; items: number; tokens: number }[] = [];

  return async function reserve(items: number, tokens: number): Promise<void> {
    for (;;) {
      const now = Date.now();
      sent = sent.filter((entry) => now - entry.at < windowMs);

      const oldest = sent[0];
      const usedItems = sent.reduce((total, entry) => total + entry.items, 0);
      const usedTokens = sent.reduce((total, entry) => total + entry.tokens, 0);

      // An empty window always passes, so one oversized request cannot wait forever.
      if (!oldest || (usedItems + items <= maxItems && usedTokens + tokens <= maxTokens)) {
        sent.push({ at: now, items, tokens });
        return;
      }

      await sleep(oldest.at + windowMs - now);
    }
  };
}
