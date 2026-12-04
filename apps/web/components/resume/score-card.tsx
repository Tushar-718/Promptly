type Tone = "good" | "ok" | "bad" | "none";

const TONE_STYLES: Record<Tone, { number: string; bar: string }> = {
  good: { number: "text-green-700", bar: "bg-green-600" },
  ok: { number: "text-amber-700", bar: "bg-amber-500" },
  bad: { number: "text-red-700", bar: "bg-red-600" },
  none: { number: "text-neutral-400", bar: "bg-neutral-300" },
};

type ScoreCardProps = {
  title: string;
  // null means there is no score to show (for example, no job description was given)
  score: number | null;
  label: string;
  tone: Tone;
  note: string;
};

export function ScoreCard({ title, score, label, tone, note }: ScoreCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <section aria-label={title} className="space-y-2 rounded-md border border-neutral-200 p-4">
      <h2 className="text-sm font-medium text-neutral-600">{title}</h2>
      <p className={`text-4xl font-bold ${styles.number}`}>
        {score === null ? "–" : score}
        {score !== null && <span className="text-lg font-normal text-neutral-400"> / 100</span>}
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-neutral-100" aria-hidden="true">
        <div className={`h-full rounded-full ${styles.bar}`} style={{ width: `${score ?? 0}%` }} />
      </div>
      <p className="text-sm font-medium">{label}</p>
      <p className="text-sm text-neutral-500">{note}</p>
    </section>
  );
}
