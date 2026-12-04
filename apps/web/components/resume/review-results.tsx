import type { AtsCheck, JobRequirement, ResumeReviewResponse } from "@promptly/shared";
import { ScoreCard } from "@/components/resume/score-card";

const CHECK_BADGE = {
  pass: { symbol: "✓", text: "Passed", style: "bg-green-50 text-green-700" },
  partial: { symbol: "!", text: "Partly", style: "bg-amber-50 text-amber-700" },
  fail: { symbol: "✕", text: "Missing", style: "bg-red-50 text-red-700" },
} as const;

const REQUIREMENT_BADGE = {
  met: { text: "Met", style: "bg-green-50 text-green-700" },
  partial: { text: "Partly", style: "bg-amber-50 text-amber-700" },
  missing: { text: "Missing", style: "bg-red-50 text-red-700" },
  unverified: { text: "Not confirmed", style: "bg-neutral-100 text-neutral-600" },
} as const;

const REMOVED_LABELS = {
  name: "name",
  email: "email",
  phone: "phone",
  link: "links",
  location: "address or location",
  personalDetail: "personal detail lines",
} as const;

function CheckRow({ check }: { check: AtsCheck }) {
  const badge = CHECK_BADGE[check.status];

  return (
    <li className="flex gap-3 py-2">
      <span
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${badge.style}`}
        aria-hidden="true"
      >
        {badge.symbol}
      </span>
      <div className="text-sm">
        <p className="font-medium">
          {check.label} <span className="sr-only">({badge.text})</span>
        </p>
        <p className="text-neutral-600">{check.detail}</p>
      </div>
    </li>
  );
}

function RequirementRow({ item }: { item: JobRequirement }) {
  const badge = REQUIREMENT_BADGE[item.status];

  return (
    <li className="space-y-1 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge.style}`}>{badge.text}</span>
        <span className="rounded border border-neutral-200 px-2 py-0.5 text-xs text-neutral-600">
          {item.importance === "must" ? "Must have" : "Nice to have"}
        </span>
        <span className="font-medium">{item.requirement}</span>
      </div>
      {item.evidence && <p className="pl-1 text-neutral-500">From your resume: “{item.evidence}”</p>}
      {item.status === "unverified" && (
        <p className="pl-1 text-neutral-500">
          The AI said this was covered, but the evidence could not be found in your resume.
        </p>
      )}
    </li>
  );
}

function atsTone(level: ResumeReviewResponse["ats"]["level"]) {
  return level === "strong" ? "good" : level === "fair" ? "ok" : "bad";
}

export function ReviewResults({ result }: { result: ResumeReviewResponse }) {
  const { ats, feedback, match, privacy } = result;
  const removedItems = (Object.keys(REMOVED_LABELS) as (keyof typeof REMOVED_LABELS)[])
    .filter((key) => privacy.removed[key] > 0)
    .map((key) => `${privacy.removed[key]} ${REMOVED_LABELS[key]}`);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <ScoreCard
          title="ATS readiness"
          score={ats.score}
          label={ats.level === "strong" ? "Strong" : ats.level === "fair" ? "Fair" : "Needs work"}
          tone={atsTone(ats.level)}
          note="How easily software can read and sort your resume."
        />
        {match && match.score !== null ? (
          <ScoreCard
            title="Job match"
            score={match.score}
            label={
              match.level === "strong" ? "Strong match" : match.level === "partial" ? "Partial match" : "Weak match"
            }
            tone={match.level === "strong" ? "good" : match.level === "partial" ? "ok" : "bad"}
            note="How many of the job's requirements your resume shows."
          />
        ) : (
          <ScoreCard
            title="Job match"
            score={null}
            label={match ? "Not enough to judge" : "No job description"}
            tone="none"
            note={
              match
                ? "The job description listed too few requirements to compare."
                : "Paste a job description to see how well you fit the role."
            }
          />
        )}
      </div>

      <p className="text-sm text-neutral-500">
        These scores are guides, not a verdict. The ATS score checks common formatting and content points; it is not any
        company&apos;s real system.
      </p>

      {match && (
        <section aria-label="Job match details" className="space-y-3">
          <h2 className="text-lg font-semibold">How you match this job</h2>
          <p className="text-sm text-neutral-700">{match.summary}</p>
          {match.requirements.length > 0 && (
            <ul className="divide-y divide-neutral-100 rounded-md border border-neutral-200 px-4">
              {match.requirements.map((item) => (
                <RequirementRow key={`${item.importance}-${item.requirement}`} item={item} />
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-label="Feedback" className="space-y-4">
        <h2 className="text-lg font-semibold">Feedback on your resume</h2>
        <p className="text-sm text-neutral-700">{feedback.summary}</p>

        {feedback.strengths.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-green-700">What works</h3>
            <ul className="space-y-3">
              {feedback.strengths.map((item) => (
                <li key={item.point} className="rounded-md border border-green-100 bg-green-50/50 p-3 text-sm">
                  <p className="font-medium">{item.point}</p>
                  <p className="mt-1 text-neutral-500">“{item.evidence}”</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {feedback.weaknesses.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-red-700">What to improve</h3>
            <ul className="space-y-3">
              {feedback.weaknesses.map((item) => (
                <li key={item.point} className="rounded-md border border-red-100 bg-red-50/50 p-3 text-sm">
                  <p className="font-medium">{item.point}</p>
                  {item.evidence && <p className="mt-1 text-neutral-500">“{item.evidence}”</p>}
                  <p className="mt-2">
                    <span className="font-medium">Try: </span>
                    {item.fix}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-label="ATS checks" className="space-y-2">
        <h2 className="text-lg font-semibold">ATS checks</h2>
        <ul className="divide-y divide-neutral-100 rounded-md border border-neutral-200 px-4">
          {ats.checks.map((check) => (
            <CheckRow key={check.id} check={check} />
          ))}
        </ul>
      </section>

      <details className="rounded-md border border-neutral-200 p-4 text-sm">
        <summary className="cursor-pointer font-medium">
          What was sent to the AI{removedItems.length > 0 ? ` (${removedItems.length} kinds of details removed)` : ""}
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-neutral-600">
            {removedItems.length > 0
              ? `Before the AI saw your resume, we removed: ${removedItems.join(", ")}. The filter is not perfect, so check the text below.`
              : "Nothing needed removing, but the filter is not perfect, so check the text below."}
          </p>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded bg-neutral-50 p-3 text-xs text-neutral-700">
            {privacy.sentText}
          </pre>
        </div>
      </details>

      <p className="text-xs text-neutral-500">
        AI can make mistakes: check important details. Tokens used: {result.usage.inputTokens} in,{" "}
        {result.usage.outputTokens} out.
      </p>
    </div>
  );
}
