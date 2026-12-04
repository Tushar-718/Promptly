import { describe, expect, it } from "vitest";

import { scoreJobMatch, type ModelRequirement } from "../src/modules/resume/job-match.js";

const resume = [
  "Experience",
  "• Developed REST APIs using Node.js and Express for the payments team",
  "• Reduced average API response time from 800 ms to 320 ms by adding Redis caching",
  "Skills",
  "Node.js, Express, PostgreSQL, Redis, Docker, Git, AWS",
].join("\n");

const met = (requirement: string, evidence: string, importance: "must" | "nice" = "must"): ModelRequirement => ({
  requirement,
  importance,
  status: "met",
  evidence,
});
const missing = (requirement: string, importance: "must" | "nice" = "must"): ModelRequirement => ({
  requirement,
  importance,
  status: "missing",
  evidence: null,
});

const score = (requirements: ModelRequirement[]) => scoreJobMatch({ summary: "s", requirements, sentResume: resume });

describe("scoreJobMatch", () => {
  it("scores 100 when every requirement is met with a real quote", () => {
    const report = score([
      met("Node.js APIs", "Developed REST APIs using Node.js and Express"),
      met("Caching", "Reduced average API response time from 800 ms to 320 ms by adding Redis caching"),
      met("Docker", "Node.js, Express, PostgreSQL, Redis, Docker, Git, AWS"),
    ]);

    expect(report.score).toBe(100);
    expect(report.level).toBe("strong");
    expect(report.counts).toEqual({ met: 3, partial: 0, missing: 0, unverified: 0 });
  });

  it("scores 0 when nothing is met", () => {
    const report = score([missing("Kubernetes"), missing("Go"), missing("Terraform")]);

    expect(report.score).toBe(0);
    expect(report.level).toBe("weak");
  });

  it("weights must-haves three times more than nice-to-haves", () => {
    // three must-haves met (9 of 9 points) + one nice-to-have missing (0 of 1 point) = 90%
    const report = score([
      met("Node.js", "Developed REST APIs using Node.js and Express", "must"),
      missing("Kubernetes", "nice"),
      met("Redis", "Node.js, Express, PostgreSQL, Redis, Docker, Git, AWS", "must"),
      met("Docker", "Node.js, Express, PostgreSQL, Redis, Docker, Git, AWS", "must"),
    ]);

    expect(report.score).toBe(Math.round((9 / 10) * 100));
  });

  it("gives half points for a partial match", () => {
    const report = score([
      {
        requirement: "Kafka",
        importance: "must",
        status: "partial",
        evidence: "Node.js, Express, PostgreSQL, Redis, Docker, Git, AWS",
      },
      missing("Go"),
      missing("Rust"),
    ]);

    expect(report.score).toBe(Math.round((1.5 / 9) * 100));
  });

  it("does not trust a 'met' claim whose quote is not in the resume", () => {
    const report = score([
      met("Kubernetes", "Managed production Kubernetes clusters serving 2 million users"),
      met("Node.js", "Developed REST APIs using Node.js and Express"),
      missing("Go"),
    ]);

    const invented = report.requirements.find((r) => r.requirement === "Kubernetes");

    expect(invented?.status).toBe("unverified");
    expect(invented?.evidence).toBeNull();
    expect(report.counts.unverified).toBe(1);
    expect(report.score).toBe(Math.round((3 / 9) * 100));
  });

  it("treats a 'met' claim with no quote as unverified", () => {
    const report = score([
      { requirement: "Docker", importance: "must", status: "met", evidence: null },
      missing("Go"),
      missing("Rust"),
    ]);

    expect(report.counts.unverified).toBe(1);
  });

  it("does not hand out a score when the job description gave too few requirements", () => {
    const report = score([met("Node.js", "Developed REST APIs using Node.js and Express"), missing("Go")]);

    expect(report.score).toBeNull();
    expect(report.level).toBe("unknown");
  });

  it("lists must-haves first and gaps before matches", () => {
    const report = score([
      met("Docker", "Node.js, Express, PostgreSQL, Redis, Docker, Git, AWS", "nice"),
      missing("Kubernetes", "nice"),
      met("Node.js", "Developed REST APIs using Node.js and Express", "must"),
      missing("Go", "must"),
    ]);

    expect(report.requirements.map((r) => r.requirement)).toEqual(["Go", "Node.js", "Kubernetes", "Docker"]);
  });

  it("is deterministic", () => {
    const input = [met("Node.js", "Developed REST APIs using Node.js and Express"), missing("Go"), missing("Rust")];

    expect(score(input)).toEqual(score(input));
  });
});
