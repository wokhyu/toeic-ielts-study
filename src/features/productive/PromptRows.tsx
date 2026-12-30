import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconCheck, IconChevronRight } from '../../components/icons.tsx';
import type { SpeakingSet, WritingPrompt } from '../../content/schema.ts';

/** One prompt in a list; the whole row opens it. */
function Row({
  to,
  part,
  title,
  note,
  done,
}: {
  to: string;
  /** What kind of task it is, or when it is due. */
  part?: string;
  title: string;
  note: ReactNode;
  /** What was done with it before, e.g. "Đã nộp". */
  done?: string;
}) {
  return (
    <li>
      <Link
        to={to}
        className="flex min-h-14 items-center gap-3 px-4 py-3 text-sm transition hover:bg-subtle sm:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{title}</span>
          <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
            {part && <span className="font-medium text-ink-soft">{part}</span>}
            {note}
          </span>
        </span>
        {done ? (
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-ok-ink">
            <IconCheck size={15} strokeWidth={3} /> {done}
          </span>
        ) : (
          <IconChevronRight className="shrink-0 text-ink-faint" />
        )}
      </Link>
    </li>
  );
}

export function WritingRow({ prompt: p, to, done }: { prompt: WritingPrompt; to: string; done: boolean }) {
  return (
    <Row
      to={to}
      part={`Task ${p.task}`}
      title={p.title_vi}
      note={<span>{`${p.minutes} phút, ít nhất ${p.min_words} từ`}</span>}
      done={done ? 'Đã nộp' : undefined}
    />
  );
}

export function SpeakingRow({
  set,
  to,
  weeks,
  done,
}: {
  set: SpeakingSet;
  to: string;
  /** Roadmap weeks the set belongs to, e.g. "Tuần 3–4". */
  weeks?: string;
  done: boolean;
}) {
  return (
    <Row
      to={to}
      part={weeks}
      title={set.topic_vi}
      note={<span lang="en">{set.part2.cue}</span>}
      done={done ? 'Đã ghi âm' : undefined}
    />
  );
}
