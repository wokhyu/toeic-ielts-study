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
export function WeekFocus({ focus, className = '' }: { focus: Record<string, string>; className?: string }) {
  const { milestone, ...skills } = focus;
  return (
    <div className={className}>
      {milestone && (
        <p className="mb-2 rounded-xl bg-butter-soft px-3 py-2 text-sm font-medium text-ink">{milestone}</p>
      )}
      <dl className="grid gap-1 text-sm sm:grid-cols-2">
        {Object.entries(skills).map(([k, v]) => (
          <div key={k}>
            <dt className="inline font-medium text-ink">{LABELS[k] ?? k}: </dt>
            <dd className="inline text-ink-soft">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
