const LABELS: Record<string, string> = {
  book: 'Giáo trình',
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
  writing_load: 'Lượng Writing',
  speaking: 'Speaking',
  goal: 'Nói và viết được',
  sound: 'Phát âm',
  vocab: 'Từ vựng',
  grammar: 'Ngữ pháp',
};

/** What a week is about: its checkpoint, if any, then one line per skill. */
export function WeekFocus({
  focus,
  narrow = false,
  className = '',
}: {
  focus: Record<string, string>;
  /** Stays in one column from the large breakpoint, for a side column. */
  narrow?: boolean;
  className?: string;
}) {
  const { milestone, ...skills } = focus;
  return (
    <div className={className}>
      {milestone && (
        <p className="mb-3 rounded-xl bg-butter-soft px-3 py-2 text-sm font-medium text-ink">{milestone}</p>
      )}
      <dl className={`grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 ${narrow ? 'lg:grid-cols-1' : ''}`}>
        {Object.entries(skills).map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-ink-muted">{LABELS[k] ?? k}</dt>
            <dd className="text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
