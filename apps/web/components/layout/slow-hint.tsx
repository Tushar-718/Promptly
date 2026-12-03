// Shown when a request takes unusually long. The free API server sleeps after
// 15 idle minutes, and waking it can take up to a minute.
export function SlowHint({ show }: { show: boolean }) {
  if (!show) return null;

  return (
    <p role="status" className="text-sm text-neutral-500">
      Still working. The free server may be waking up after a quiet period. This can take up to a minute.
    </p>
  );
}
