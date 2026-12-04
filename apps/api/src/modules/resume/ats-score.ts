import type { AtsCheck, AtsCheckStatus, AtsReport } from "@promptly/shared";
import { EMAIL, PHONE, PROFILE_LINK } from "./patterns.js";

const YEAR = /\b(19|20)\d{2}\b/g;
// Characters that usually mean an icon font or a broken extraction
const ODD_CHARS = /[\uFFFD\uE000-\uF8FF]/g;

const SECTION_HEADINGS = {
  experience: /^(professional |work |relevant |career )?(experience|employment( history)?|history)$/i,
  education: /^(education|academic( background| qualifications)?|qualifications)$/i,
  skills: /^((technical|core|key) )?(skills|competencies|technologies)( (&|and) (tools|technologies))?$/i,
} as const;

const ACTION_VERBS = new Set([
  "achieved",
  "analyzed",
  "architected",
  "automated",
  "built",
  "collaborated",
  "coordinated",
  "created",
  "delivered",
  "deployed",
  "designed",
  "developed",
  "drove",
  "enhanced",
  "established",
  "executed",
  "generated",
  "implemented",
  "improved",
  "increased",
  "initiated",
  "integrated",
  "launched",
  "led",
  "maintained",
  "managed",
  "mentored",
  "migrated",
  "optimized",
  "owned",
  "reduced",
  "refactored",
  "resolved",
  "scaled",
  "shipped",
  "streamlined",
  "supported",
  "tested",
  "wrote",
]);

function status(score: number): AtsCheckStatus {
  if (score >= 1) return "pass";
  if (score > 0) return "partial";
  return "fail";
}

function makeCheck(id: string, label: string, weight: number, score: number, detail: string): AtsCheck {
  const clamped = Math.max(0, Math.min(1, score));
  return { id, label, weight, score: clamped, status: status(clamped), detail };
}

function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

function hasHeading(lines: string[], pattern: RegExp) {
  // A heading is a short line on its own, such as "Experience" or "SKILLS:"
  return lines.some((line) => line.length <= 40 && pattern.test(line.replace(/[:|\s]+$/, "").trim()));
}

function startsWithActionVerb(line: string) {
  const firstWord = line
    .replace(/^[\s•●▪◦\-*–—]+/, "")
    .split(/\s+/)[0]
    ?.toLowerCase()
    .replace(/[^a-z]/g, "");
  return firstWord !== undefined && ACTION_VERBS.has(firstWord);
}

function isQuantifiedAchievement(line: string) {
  if (countWords(line) < 5) return false;
  const withoutNoise = line.replace(EMAIL, " ").replace(PHONE, " ").replace(YEAR, " ");
  return /\d/.test(withoutNoise);
}

export function computeAtsReport(input: { text: string; pageCount: number }): AtsReport {
  const { text, pageCount } = input;
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const wordCount = countWords(text);

  const quantifiedLines = lines.filter(isQuantifiedAchievement).length;
  const actionVerbLines = lines.filter((line) => countWords(line) >= 4 && startsWithActionVerb(line)).length;
  const oddCharRatio = (text.match(ODD_CHARS)?.length ?? 0) / Math.max(text.length, 1);

  const checks: AtsCheck[] = [];

  // --- Contact details: an ATS must be able to find who you are
  const hasEmail = EMAIL.test(text);
  checks.push(
    makeCheck(
      "email",
      "Email address",
      10,
      hasEmail ? 1 : 0,
      hasEmail ? "An email address was found." : "No email address found. Add one near the top.",
    ),
  );

  const hasPhone = PHONE.test(text);
  checks.push(
    makeCheck(
      "phone",
      "Phone number",
      8,
      hasPhone ? 1 : 0,
      hasPhone ? "A phone number was found." : "No phone number found. Add one near the top.",
    ),
  );

  const hasLink = PROFILE_LINK.test(text);
  checks.push(
    makeCheck(
      "links",
      "LinkedIn or GitHub link",
      4,
      hasLink ? 1 : 0,
      hasLink
        ? "A profile link was found."
        : "No LinkedIn or GitHub address found as visible text. Write the full address, because link text can be lost when a resume is parsed.",
    ),
  );

  // --- Standard sections: parsers look for these headings
  const sections = [
    { id: "section_experience", label: "Experience section", weight: 12, key: "experience", name: "Experience" },
    { id: "section_education", label: "Education section", weight: 8, key: "education", name: "Education" },
    { id: "section_skills", label: "Skills section", weight: 10, key: "skills", name: "Skills" },
  ] as const;

  for (const section of sections) {
    const found = hasHeading(lines, SECTION_HEADINGS[section.key]);
    checks.push(
      makeCheck(
        section.id,
        section.label,
        section.weight,
        found ? 1 : 0,
        found
          ? `A "${section.name}" heading was found.`
          : `No "${section.name}" heading found. Use a plain heading on its own line, such as "${section.name}".`,
      ),
    );
  }

  // --- Length: too short looks thin, too long gets skimmed
  const wordScore =
    wordCount >= 250 && wordCount <= 900
      ? 1
      : (wordCount >= 150 && wordCount < 250) || (wordCount > 900 && wordCount <= 1200)
        ? 0.6
        : 0.2;
  const pageScore = pageCount <= 2 ? 1 : pageCount === 3 ? 0.6 : 0.3;
  const lengthScore = Math.min(wordScore, pageScore);
  const lengthDetail =
    lengthScore === 1
      ? `Length is good (${wordCount} words, ${pageCount} page${pageCount === 1 ? "" : "s"}).`
      : pageScore < 1
        ? `The resume has ${pageCount} pages. One or two pages is the usual target.`
        : wordCount < 250
          ? `Only ${wordCount} words. Add detail about your work and results.`
          : `${wordCount} words is long. Cut older or less relevant detail.`;
  checks.push(makeCheck("length", "Length", 8, lengthScore, lengthDetail));

  // --- Impact: numbers and strong verbs
  const quantifiedScore = quantifiedLines >= 3 ? 1 : quantifiedLines === 2 ? 0.7 : quantifiedLines === 1 ? 0.4 : 0;
  checks.push(
    makeCheck(
      "quantified",
      "Results with numbers",
      14,
      quantifiedScore,
      quantifiedScore === 1
        ? `${quantifiedLines} lines include measurable results.`
        : `Only ${quantifiedLines} line${quantifiedLines === 1 ? "" : "s"} include numbers. Add figures such as percentages, counts or amounts to at least 3 achievements.`,
    ),
  );

  const verbScore = Math.min(1, actionVerbLines / 4);
  checks.push(
    makeCheck(
      "action_verbs",
      "Strong action verbs",
      8,
      verbScore,
      verbScore === 1
        ? `${actionVerbLines} lines start with an action verb.`
        : `Only ${actionVerbLines} line${actionVerbLines === 1 ? "" : "s"} start with an action verb such as "Built" or "Led". Start more achievements that way.`,
    ),
  );

  // --- Extraction quality: icon fonts and broken glyphs confuse parsers
  const cleanScore = oddCharRatio === 0 ? 1 : oddCharRatio < 0.005 ? 0.5 : 0;
  checks.push(
    makeCheck(
      "clean_text",
      "Readable text",
      6,
      cleanScore,
      cleanScore === 1
        ? "The text extracted cleanly."
        : "Some characters did not extract properly (often icons or special fonts). Use plain text for contact details and headings.",
    ),
  );

  const totalWeight = checks.reduce((sum, check) => sum + check.weight, 0);
  const earned = checks.reduce((sum, check) => sum + check.weight * check.score, 0);
  const score = Math.round((earned / totalWeight) * 100);

  return {
    score,
    level: score >= 80 ? "strong" : score >= 55 ? "fair" : "weak",
    checks,
    stats: { wordCount, pageCount, quantifiedLines, actionVerbLines },
  };
}
