import { describe, expect, it } from "vitest";
import { checkCitations } from "../src/modules/documents/citations.js";

describe("checkCitations", () => {
  it("collects the cited numbers once, in order", () => {
    expect(checkCitations("Five days [3]. By bank [1][3].", 5)).toEqual({
      answer: "Five days [3]. By bank [1][3].",
      cited: [1, 3],
    });
  });

  it("splits a list of numbers into separate markers", () => {
    expect(checkCitations("Five days [1, 2].", 5)).toEqual({ answer: "Five days [1][2].", cited: [1, 2] });
  });

  it("removes citations of sources that were never sent", () => {
    expect(checkCitations("Five days [7]. By bank [0, 2].", 5)).toEqual({
      answer: "Five days. By bank [2].",
      cited: [2],
    });
  });
});
