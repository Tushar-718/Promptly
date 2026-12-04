// A model can "quote" a resume line that does not exist. Every quote is checked against the
// text that was actually sent, and anything that cannot be found is dropped.

export type Strength = { point: string; evidence: string };
export type Weakness = { point: string; evidence: string | null; fix: string };
export type ResumeFeedback = { summary: string; strengths: Strength[]; weaknesses: Weakness[] };

const MIN_QUOTE_LENGTH = 15;

// Compare only letters and digits, in lower case, so line breaks, bullets, spacing and
// curly or straight quotes cannot make a real quote look fake.
function squash(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

export function quoteAppearsIn(quote: string, text: string) {
  const squashedQuote = squash(quote);

  // Very short quotes ("React") would match almost anything and prove nothing.
  if (squashedQuote.length < MIN_QUOTE_LENGTH) return false;

  return squash(text).includes(squashedQuote);
}

export function keepVerifiedFeedback(feedback: ResumeFeedback, sentText: string) {
  const strengths = feedback.strengths.filter((item) => quoteAppearsIn(item.evidence, sentText));

  // A weakness without a quote is allowed (something is missing). One with a quote that
  // does not exist is not trusted at all.
  const weaknesses = feedback.weaknesses.filter(
    (item) => item.evidence === null || quoteAppearsIn(item.evidence, sentText),
  );

  return {
    feedback: { summary: feedback.summary, strengths, weaknesses },
    dropped: {
      strengths: feedback.strengths.length - strengths.length,
      weaknesses: feedback.weaknesses.length - weaknesses.length,
    },
  };
}
