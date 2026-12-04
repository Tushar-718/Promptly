import { describe, expect, it } from "vitest";

import { keepVerifiedFeedback, quoteAppearsIn, type ResumeFeedback } from "../src/modules/resume/evidence.js";

const text = [
  "Experience",
  "• Built a REST API serving 20,000 daily requests and cut response time by 35%",
  "• Led a team of 4 engineers shipping a React dashboard",
  "Skills",
  "TypeScript, React, Node.js",
].join("\n");

describe("quoteAppearsIn", () => {
  it("finds an exact quote", () => {
    expect(quoteAppearsIn("Built a REST API serving 20,000 daily requests", text)).toBe(true);
  });

  it("ignores case, bullets, spacing and quote style", () => {
    expect(quoteAppearsIn("built a rest api  serving 20,000\ndaily requests", text)).toBe(true);
    expect(quoteAppearsIn("• Led a team of 4 engineers", text)).toBe(true);
    expect(quoteAppearsIn("Led a team of 4 engineers — shipping a React dashboard", text)).toBe(true);
  });

  it("rejects a quote that is not in the text", () => {
    expect(quoteAppearsIn("Managed a team of 40 engineers across three countries", text)).toBe(false);
  });

  it("rejects a quote with one changed number", () => {
    expect(quoteAppearsIn("Built a REST API serving 200,000 daily requests", text)).toBe(false);
  });

  it("rejects very short quotes, which would prove nothing", () => {
    expect(quoteAppearsIn("React", text)).toBe(false);
    expect(quoteAppearsIn("", text)).toBe(false);
  });
});

describe("keepVerifiedFeedback", () => {
  const feedback: ResumeFeedback = {
    summary: "A short, factual resume.",
    strengths: [
      { point: "Clear result", evidence: "cut response time by 35%" },
      { point: "Invented leadership", evidence: "Managed a department of 200 people worldwide" },
    ],
    weaknesses: [
      { point: "No summary section", evidence: null, fix: "Add two lines at the top about your focus." },
      { point: "Vague skills", evidence: "TypeScript, React, Node.js", fix: "Group skills by area." },
      {
        point: "Made-up weakness",
        evidence: "Responsible for various duties at several companies",
        fix: "Be specific.",
      },
    ],
  };

  it("keeps verified items and drops invented ones", () => {
    const { feedback: kept, dropped } = keepVerifiedFeedback(feedback, text);

    expect(kept.strengths.map((s) => s.point)).toEqual(["Clear result"]);
    expect(kept.weaknesses.map((w) => w.point)).toEqual(["No summary section", "Vague skills"]);
    expect(dropped).toEqual({ strengths: 1, weaknesses: 1 });
  });

  it("keeps a weakness that has no quote because something is missing", () => {
    const { feedback: kept } = keepVerifiedFeedback(feedback, text);

    expect(kept.weaknesses[0]?.evidence).toBeNull();
  });

  it("keeps the summary unchanged", () => {
    expect(keepVerifiedFeedback(feedback, text).feedback.summary).toBe("A short, factual resume.");
  });
});
