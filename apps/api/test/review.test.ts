import { beforeEach, describe, expect, it, vi } from "vitest";

// The two AI services and the logger need real environment variables, so they are replaced here.
// What is tested is the order of work and what each step is allowed to see.
const generateResumeFeedback = vi.fn();
const generateJobMatch = vi.fn();

vi.mock("../src/modules/resume/feedback.service.js", () => ({ generateResumeFeedback }));
vi.mock("../src/modules/resume/job-match.service.js", () => ({ generateJobMatch }));
vi.mock("../src/lib/logger.js", () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const { reviewResume } = await import("../src/modules/resume/review.service.js");

const resume = [
  "Priya Sharma",
  "priya.sharma@example.com | +91 98765 43210 | Bengaluru, Karnataka 560001",
  "Experience",
  "• Built a REST API serving 20,000 daily requests and cut response time by 35%",
  "• Led a team of 4 engineers shipping a React dashboard used by 1,200 customers",
  "Education",
  "B.Tech Computer Science, 2018",
  "Skills",
  "TypeScript, React, Node.js, PostgreSQL, Docker, AWS and many other tools and frameworks",
  "I enjoy building reliable software together with other people and learning new things every week.",
].join("\n");

const jobDescription =
  "We need a backend engineer with Node.js, PostgreSQL and Docker experience for our payments team.";

const feedbackResult = {
  feedback: { summary: "Fine.", strengths: [], weaknesses: [] },
  usage: { inputTokens: 100, outputTokens: 50 },
  dropped: { strengths: 0, weaknesses: 0 },
};
const matchResult = {
  report: {
    score: 80,
    level: "strong",
    summary: "Good fit.",
    requirements: [],
    counts: { met: 3, partial: 0, missing: 0, unverified: 0 },
  },
  usage: { inputTokens: 200, outputTokens: 70 },
};

beforeEach(() => {
  generateResumeFeedback.mockReset().mockResolvedValue(feedbackResult);
  generateJobMatch.mockReset().mockResolvedValue(matchResult);
});

describe("reviewResume", () => {
  it("computes the ATS score from the ORIGINAL text, so contact details count", async () => {
    const result = await reviewResume("user-1", { resumeText: resume });

    const email = result.ats.checks.find((c) => c.id === "email");
    const phone = result.ats.checks.find((c) => c.id === "phone");

    expect(email?.status).toBe("pass");
    expect(phone?.status).toBe("pass");
  });

  it("sends only the REDACTED text to the AI", async () => {
    await reviewResume("user-1", { resumeText: resume, jobDescription });

    const sentToFeedback = generateResumeFeedback.mock.calls[0]?.[1] as string;
    const sentToMatch = generateJobMatch.mock.calls[0]?.[1] as string;

    for (const sent of [sentToFeedback, sentToMatch]) {
      for (const secret of ["Priya", "Sharma", "priya.sharma@example.com", "98765", "Bengaluru", "560001"]) {
        expect(sent, `"${secret}" reached the AI`).not.toContain(secret);
      }
      expect(sent).toContain("Built a REST API serving 20,000 daily requests");
    }
  });

  it("returns the exact text that was sent, so the user can check it", async () => {
    const result = await reviewResume("user-1", { resumeText: resume });

    expect(result.privacy.sentText).toBe(generateResumeFeedback.mock.calls[0]?.[1]);
    expect(result.privacy.removed.email).toBe(1);
    expect(result.privacy.removed.phone).toBe(1);
  });

  it("skips the job match when there is no job description", async () => {
    const result = await reviewResume("user-1", { resumeText: resume });

    expect(generateJobMatch).not.toHaveBeenCalled();
    expect(result.match).toBeNull();
    expect(result.usage).toEqual({ inputTokens: 100, outputTokens: 50 });
  });

  it("runs the job match with a job description and adds up the tokens", async () => {
    const result = await reviewResume("user-1", { resumeText: resume, jobDescription });

    expect(generateJobMatch).toHaveBeenCalledOnce();
    expect(generateJobMatch.mock.calls[0]?.[2]).toBe(jobDescription);
    expect(result.match?.score).toBe(80);
    expect(result.usage).toEqual({ inputTokens: 300, outputTokens: 120 });
  });

  it("uses the page count it was given, or estimates one", async () => {
    const given = await reviewResume("user-1", { resumeText: resume, pageCount: 4 });
    const estimated = await reviewResume("user-1", { resumeText: resume });

    expect(given.ats.stats.pageCount).toBe(4);
    expect(estimated.ats.stats.pageCount).toBe(1);
  });

  it("passes on an AI failure instead of returning a half result", async () => {
    generateResumeFeedback.mockRejectedValue(new Error("boom"));

    await expect(reviewResume("user-1", { resumeText: resume })).rejects.toThrow("boom");
  });
});
