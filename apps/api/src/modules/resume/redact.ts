import { EMAIL, PHONE, globalOf } from "./patterns.js";

// Removes personal details from a resume BEFORE the text is sent to the AI provider.
// It is a best-effort filter built on patterns, not a guarantee: the user can always
// see the exact text that was sent (see the review response) and edit the original.

export type RedactionCounts = {
  name: number;
  email: number;
  phone: number;
  link: number;
  location: number;
  personalDetail: number;
};

export type RedactionResult = { text: string; counts: RedactionCounts };

const TOKENS = {
  name: "[NAME]",
  email: "[EMAIL]",
  phone: "[PHONE]",
  link: "[LINK]",
  location: "[LOCATION]",
  personalDetail: "[PERSONAL DETAIL REMOVED]",
} as const;

const US_STATE_CODE =
  /,\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/;

// "123 Maple Dr.", "12, MG Road", "#4 3rd Cross Street": a number followed by up to four words and a street word.
const STREET_ADDRESS =
  /(?:#\s?)?\b\d{1,6}[A-Za-z]?,?\s+(?:[\p{L}.'’-]+\s+){0,4}?(?:st|street|rd|road|ave|avenue|blvd|boulevard|dr|drive|ln|lane|ct|court|way|pl|place|nagar|marg|colony|layout|sector|cross|main|apartments?|apt|flat)\b\.?/giu;

// "Anywhere, MA 02116" or "Austin, TX": a place name, a US state code and an optional ZIP.
const CITY_STATE_ZIP = new RegExp(
  `\\b\\p{Lu}[\\p{L}.'’-]*(?:\\s+\\p{Lu}[\\p{L}.'’-]*){0,3}${US_STATE_CODE.source}(?:\\s+\\d{5}(?:-\\d{4})?)?`,
  "gu",
);
// Lines like "Date of Birth: 01/02/1999" or "Father's Name: ..." are removed completely.
const PERSONAL_DETAIL_LABEL =
  /^\s*(date of birth|d\.?o\.?b\.?|father'?s?\s+name|mother'?s?\s+name|marital status|nationality|passport(\s+(no\.?|number))?|gender|sex|religion|caste|aadh?aar(\s+(no\.?|number))?|pan(\s+(card|no\.?|number))?|visa status|age)\s*[:\-–]/i;

// "Address: ..." and similar labels
const LOCATION_LABEL = /^\s*(current |permanent |home |mailing )?(address|location|residence|based in|city)\s*[:\-–]/i;

// Web addresses: with a scheme, with www, or on a well-known profile site.
// Bare domains such as "Socket.io" or "ASP.NET" are NOT touched, because they are usually technologies.
const LINK =
  /\b(?:https?:\/\/|www\.)\S+|\b(?:[a-z0-9-]+\.)?(?:linkedin|github|gitlab|bitbucket|behance|dribbble|medium|twitter|instagram|facebook|leetcode|kaggle|stackoverflow|codepen|hackerrank|codechef)\.com\/?\S*|\bx\.com\/\S+/gi;

const ANY_SECTION_HEADING =
  /^(professional |work |relevant |career )?(experience|employment( history)?|history)$|^(education|academic( background| qualifications)?|qualifications)$|^((technical|core|key) )?(skills|competencies|technologies)( (&|and) (tools|technologies))?$|^(summary|professional summary|objective|career objective|profile|about( me)?|projects?|certifications?|achievements?|awards?|languages?|interests|publications)$/i;

const PLACE_WORDS = new Set(
  [
    // countries
    "india",
    "usa",
    "u.s.a",
    "us",
    "united states",
    "uk",
    "united kingdom",
    "canada",
    "australia",
    "germany",
    "france",
    "singapore",
    "uae",
    "dubai",
    "netherlands",
    "ireland",
    "japan",
    "china",
    // Indian states and cities
    "karnataka",
    "maharashtra",
    "delhi",
    "new delhi",
    "tamil nadu",
    "telangana",
    "gujarat",
    "uttar pradesh",
    "west bengal",
    "kerala",
    "rajasthan",
    "haryana",
    "punjab",
    "madhya pradesh",
    "bihar",
    "odisha",
    "andhra pradesh",
    "assam",
    "jharkhand",
    "uttarakhand",
    "chhattisgarh",
    "goa",
    "bengaluru",
    "bangalore",
    "mumbai",
    "hyderabad",
    "chennai",
    "pune",
    "kolkata",
    "ahmedabad",
    "noida",
    "gurgaon",
    "gurugram",
    "jaipur",
    "lucknow",
    "chandigarh",
    "indore",
    "kochi",
    "coimbatore",
    "nagpur",
    // large cities abroad
    "london",
    "new york",
    "san francisco",
    "seattle",
    "toronto",
    "sydney",
    "berlin",
    "paris",
    "austin",
    "boston",
  ].map((word) => word.toLowerCase()),
);

const POSTAL_CODE = /\b\d{6}\b|\b\d{5}(-\d{4})?\b/;

const HEADER_MAX_LINES = 10;

function countMatches(text: string, pattern: RegExp) {
  return text.match(globalOf(pattern))?.length ?? 0;
}

function containsPlace(segment: string) {
  const lower = segment.toLowerCase();
  for (const place of PLACE_WORDS) {
    if (new RegExp(`(^|[^a-z])${place.replace(/\./g, "\\.")}([^a-z]|$)`).test(lower)) return true;
  }
  return false;
}

function looksLikeLocation(segment: string) {
  if (segment.includes("[")) return false; // already a token
  const words = segment.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 8) return false;
  return POSTAL_CODE.test(segment) || US_STATE_CODE.test(segment) || containsPlace(segment);
}

// The header block is everything above the first section heading (Experience, Education, ...).
function headerEnd(lines: string[]) {
  const limit = Math.min(lines.length, HEADER_MAX_LINES);
  for (let i = 0; i < limit; i++) {
    const line = lines[i] ?? "";
    if (line.length <= 40 && ANY_SECTION_HEADING.test(line.replace(/[:|\s]+$/, "").trim())) return i;
  }
  return limit;
}

// A name is a short line of letters at the top: "Priya Sharma", "PRIYA SHARMA", "Dr. A. P. Kumar".
function findNameLine(lines: string[], end: number) {
  for (let i = 0; i < end; i++) {
    const line = (lines[i] ?? "").trim();
    if (!line) continue;
    if (/^(resume|curriculum vitae|cv)$/i.test(line)) continue;

    // "Priya Sharma | Full Stack Developer": the name is the part before the separator.
    const segment = (line.split(/\s+[|•·–—-]\s+|\s*[|•·]\s*/)[0] ?? "").trim();
    const words = segment.split(/\s+/);
    const isNameLike =
      words.length >= 1 &&
      words.length <= 4 &&
      words.every((word) => /^[\p{L}][\p{L}.'’-]*$/u.test(word)) &&
      words.every((word) => word === word.toUpperCase() || /^\p{Lu}/u.test(word));

    return isNameLike ? { index: i, words, segment } : null; // only the first real line can be the name
  }
  return null;
}

export function redactPersonalInfo(text: string): RedactionResult {
  const counts: RedactionCounts = { name: 0, email: 0, phone: 0, link: 0, location: 0, personalDetail: 0 };
  const lines = text.split("\n");
  const end = headerEnd(lines);

  const nameLine = findNameLine(lines, end);
  const nameWords = new Set<string>();
  if (nameLine) {
    for (const word of nameLine.words) {
      const clean = word.replace(/[.'’]/g, "");
      if (clean.length >= 3) nameWords.add(clean);
    }
  }

  const redacted = lines.map((original, index) => {
    // 1. Whole-line removals
    if (PERSONAL_DETAIL_LABEL.test(original)) {
      counts.personalDetail++;
      return TOKENS.personalDetail;
    }
    if (LOCATION_LABEL.test(original)) {
      counts.location++;
      return TOKENS.location;
    }

    // 2. Patterns inside a line. Links first, so an email-like part of a URL is not counted twice.
    let line = original;

    if (nameLine && index === nameLine.index) {
      counts.name++;
      line = line.replace(nameLine.segment, TOKENS.name);
    }

    counts.link += countMatches(line, LINK);
    line = line.replace(globalOf(LINK), TOKENS.link);

    counts.email += countMatches(line, EMAIL);
    line = line.replace(globalOf(EMAIL), TOKENS.email);

    counts.phone += countMatches(line, PHONE);
    line = line.replace(globalOf(PHONE), TOKENS.phone);

    // Street addresses and "City, ST 12345" are only looked for in the header block,
    // where a contact address lives. Job lines further down ("Boston, MA") are left alone.
    if (index < end) {
      counts.location += countMatches(line, STREET_ADDRESS) + countMatches(line, CITY_STATE_ZIP);
      line = line.replace(globalOf(STREET_ADDRESS), TOKENS.location).replace(globalOf(CITY_STATE_ZIP), TOKENS.location);
    }

    // 3. In the header block, drop segments that look like a place ("Bengaluru, Karnataka 560001")
    if (index < end) {
      line = line
        .split(/(\s*[|•·]\s*)/)
        .map((part) => {
          if (/^\s*[|•·]\s*$/.test(part)) return part;
          if (looksLikeLocation(part)) {
            counts.location++;
            return TOKENS.location;
          }
          return part;
        })
        .join("");
    }

    // 4. The name can appear again elsewhere (a footer, a signature). Match the written form
    //    only (Priya / PRIYA), so a name such as "Will" does not break the word "will".
    line = line
      .split(/(\[[A-Z ]+\])/)
      .map((piece) => {
        if (/^\[[A-Z ]+\]$/.test(piece)) return piece;

        let result = piece;
        for (const word of nameWords) {
          const forms = [word, word.toUpperCase(), word[0]!.toUpperCase() + word.slice(1).toLowerCase()];
          for (const form of new Set(forms)) {
            const pattern = new RegExp(`\\b${form}\\b`, "g");
            const found = result.match(pattern)?.length ?? 0;
            if (found) {
              counts.name += found;
              result = result.replace(pattern, TOKENS.name);
            }
          }
        }
        return result;
      })
      .join("");

    return line;
  });

  return { text: redacted.join("\n"), counts };
}

export function totalRedactions(counts: RedactionCounts) {
  return Object.values(counts).reduce((sum, count) => sum + count, 0);
}
