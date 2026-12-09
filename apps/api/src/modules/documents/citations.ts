// The model writes markers like [2] or [1, 3]. Only numbers that match a source we really sent are kept.
export function checkCitations(answer: string, sourceCount: number) {
  const cited = new Set<number>();

  const checked = answer.replace(/ ?\[(\d+(?:\s*,\s*\d+)*)\]/g, (match, list: string) => {
    const valid = list
      .split(",")
      .map(Number)
      .filter((n) => n >= 1 && n <= sourceCount);

    valid.forEach((n) => cited.add(n));

    const space = match.startsWith(" ") ? " " : "";
    return valid.length > 0 ? space + valid.map((n) => `[${n}]`).join("") : "";
  });

  return { answer: checked.trim(), cited: [...cited].sort((a, b) => a - b) };
}
