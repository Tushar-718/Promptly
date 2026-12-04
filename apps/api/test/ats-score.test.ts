import { describe, expect, it } from "vitest";

import { computeAtsReport } from "../src/modules/resume/ats-score.js";
import { cleanText } from "../src/modules/resume/extract.service.ts";

const contact = "Priya Sharma\npriya@example.com | +91 98765 43210 | linkedin.com/in/priyasharma";

function strongResume() {
  const bullets = [
    "Built a REST API serving 20,000 daily requests and cut response time by 35%",
    "Led a team of 4 engineers shipping a React dashboard used by 1,200 customers",
    "Wrote integration tests that raised coverage from 40% to 85% across 6 services",
    "Reduced cloud costs by 22% after migrating workloads to containers",
    "Designed a caching layer that handled 3x more traffic during peak hours",
    "Mentored 3 junior developers and ran weekly code reviews for the platform team",
  ];
  const filler =
    "Collaborated with product designers and analysts to plan releases, review requirements and improve delivery quality. ";
  return [
    contact,
    "Experience",
    "Senior Engineer, Acme Corp, Jan 2021 - Present",
    ...bullets,
    filler.repeat(6),
    "Software Engineer, Beta Labs, Jun 2018 - Dec 2020",
    ...bullets.map((b) => `${b} (earlier role)`),
    filler.repeat(6),
    "Education",
    "B.Tech Computer Science, 2018",
    "Skills",
    "TypeScript, React, Node.js, PostgreSQL, Docker, AWS",
  ].join("\n");
}

const checkOf = (report: ReturnType<typeof computeAtsReport>, id: string) => {
  const check = report.checks.find((c) => c.id === id);
  if (!check) throw new Error(`missing check ${id}`);
  return check;
};

describe("computeAtsReport", () => {
  it("rates a complete, quantified resume as strong", () => {
    const report = computeAtsReport({ text: strongResume(), pageCount: 2 });

    expect(report.score).toBeGreaterThanOrEqual(90);
    expect(report.level).toBe("strong");
    expect(report.checks.every((c) => c.status === "pass")).toBe(true);
  });

  it("rates a bare paragraph as weak", () => {
    const text = "I am a hard working person who likes computers and wants a job in technology at a good company.";
    const report = computeAtsReport({ text, pageCount: 1 });

    expect(report.score).toBeLessThan(40);
    expect(report.level).toBe("weak");
    expect(checkOf(report, "email").status).toBe("fail");
    expect(checkOf(report, "section_experience").status).toBe("fail");
  });

  it("is deterministic and keeps the score between 0 and 100", () => {
    const input = { text: strongResume(), pageCount: 2 };
    const a = computeAtsReport(input);
    const b = computeAtsReport(input);

    expect(a).toEqual(b);
    expect(a.score).toBeGreaterThanOrEqual(0);
    expect(a.score).toBeLessThanOrEqual(100);
    expect(computeAtsReport({ text: "x", pageCount: 1 }).score).toBeGreaterThanOrEqual(0);
  });

  describe("contact details", () => {
    it.each(["+91 98765 43210", "98765 43210", "98765-43210", "(555) 123-4567", "555-123-4567", "+1 555 123 4567"])(
      "finds the phone number %s",
      (phone) => {
        const report = computeAtsReport({ text: `Name\nCall me ${phone} anytime`, pageCount: 1 });

        expect(checkOf(report, "phone").status).toBe("pass");
      },
    );

    it("does not mistake years and date ranges for a phone number", () => {
      const text = "Name\nAcme Corp 2019 - 2022\nBeta 2018 2019 2020 2021\nGraduated 2015";
      const report = computeAtsReport({ text, pageCount: 1 });

      expect(checkOf(report, "phone").status).toBe("fail");
    });

    it("finds an email and a profile link", () => {
      const report = computeAtsReport({ text: "a.b+c@mail.example.co.in\ngithub.com/someone", pageCount: 1 });

      expect(checkOf(report, "email").status).toBe("pass");
      expect(checkOf(report, "links").status).toBe("pass");
    });
  });

  describe("section headings", () => {
    it.each(["Experience", "EXPERIENCE", "Work Experience:", "Professional Experience", "Employment History"])(
      "accepts the experience heading %s",
      (heading) => {
        const report = computeAtsReport({ text: `Name\n${heading}\nDid things`, pageCount: 1 });

        expect(checkOf(report, "section_experience").status).toBe("pass");
      },
    );

    it.each(["Skills", "Technical Skills", "Core Competencies", "Skills & Tools"])(
      "accepts the skills heading %s",
      (heading) => {
        const report = computeAtsReport({ text: `Name\n${heading}\nTypeScript`, pageCount: 1 });

        expect(checkOf(report, "section_skills").status).toBe("pass");
      },
    );

    it("does not treat a sentence that mentions a section as a heading", () => {
      const text = "Name\nMy experience in sales was broad and my skills grew every year of my education";
      const report = computeAtsReport({ text, pageCount: 1 });

      expect(checkOf(report, "section_experience").status).toBe("fail");
      expect(checkOf(report, "section_skills").status).toBe("fail");
      expect(checkOf(report, "section_education").status).toBe("fail");
    });
  });

  describe("impact", () => {
    it("counts lines with real results but not dates, emails or phone numbers", () => {
      const text = [
        contact,
        "B.Tech Computer Science, 2022 to 2026 batch",
        "Cut monthly infrastructure costs by 30% through better caching",
        "Served 15,000 users during the launch week without downtime",
        "Short 5% line",
      ].join("\n");
      const report = computeAtsReport({ text, pageCount: 1 });

      expect(report.stats.quantifiedLines).toBe(2);
      expect(checkOf(report, "quantified").status).toBe("partial");
    });

    it("recognises action verbs, also after a bullet character", () => {
      const text = [
        "• Built a payment service for the checkout team",
        "- Led the migration of the billing system",
        "Responsible for many things at work",
      ].join("\n");
      const report = computeAtsReport({ text, pageCount: 1 });

      expect(report.stats.actionVerbLines).toBe(2);
    });
  });

  describe("length and extraction quality", () => {
    it("penalises a resume with too many pages", () => {
      const report = computeAtsReport({ text: strongResume(), pageCount: 4 });

      expect(checkOf(report, "length").status).toBe("partial");
      expect(checkOf(report, "length").detail).toContain("4 pages");
    });

    it("penalises a very long resume", () => {
      const text = `${strongResume()}\n${"word ".repeat(1500)}`;
      const report = computeAtsReport({ text, pageCount: 2 });

      expect(checkOf(report, "length").score).toBeLessThan(1);
    });

    it("penalises text full of icon-font characters", () => {
      const text = `${strongResume()}\n${"\uF0B7 ".repeat(40)}`;
      const report = computeAtsReport({ text, pageCount: 2 });

      expect(checkOf(report, "clean_text").status).not.toBe("pass");
    });

    it("does not penalise Word bullets once the text has been cleaned", () => {
      const text = `${strongResume()}\n${cleanText("\uF0B7 Built things in a team\n".repeat(10))}`;
      const report = computeAtsReport({ text, pageCount: 2 });

      expect(checkOf(report, "clean_text").status).toBe("pass");
    });
  });
});
