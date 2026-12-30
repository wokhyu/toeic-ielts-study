import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconCards, IconChevronRight, IconRepeat, IconTarget } from '../../components/icons.tsx';
import { Card, InfoHint, Skeleton } from '../../components/ui.tsx';
import { tagLabel } from '../../content/bank.ts';
import type { Program } from '../../content/schema.ts';
import { percent } from '../../lib/streak.ts';
import type { TodaySummary } from './useTodaySummary.ts';

const TONE = {
  butter: 'bg-butter-soft text-warn-ink',
  accent: 'bg-accent-soft text-accent-ink',
  brand: 'bg-brand-soft text-brand-ink',
};

function Row({
  to,
  icon,
  tone,
  title,
  note,
}: {
  to: string;
  icon: ReactNode;
  tone: keyof typeof TONE;
  title: string;
  note: string;
}) {
  return (
    <li>
      <Link
        to={to}
        className="-mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-subtle"
      >
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONE[tone]}`}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{title}</span>
          <span className="block text-xs text-ink-muted">{note}</span>
        </span>
        <IconChevronRight className="shrink-0 text-ink-faint" />
      </Link>
    </li>
  );
}

/** "Học thêm": what is worth doing besides the day's tasks. */
export function TodaySuggestions({
  program,
  summary,
}: {
  program: Program;
  summary: TodaySummary | null | undefined;
}) {
  const base = `/c/${program}`;
  // French has no question bank, so only the flashcards apply.
  const tested = program !== 'french';

  return (
    <Card>
      <div className="mb-1 flex items-center gap-2">
        <h2 className="font-semibold text-ink">Học thêm</h2>
        <InfoHint label="học thêm">
          {tested
            ? 'Ngoài việc trong ngày: thẻ từ vựng đến hạn ôn, câu từng làm sai đến hạn làm lại, và chủ điểm bạn đang yếu nhất trong 30 ngày qua (tính trên các chủ điểm đã làm từ 5 câu).'
            : 'Ngoài việc trong ngày: thẻ từ vựng đến hạn ôn.'}
        </InfoHint>
      </div>
      {!summary ? (
        <div className="space-y-2 py-1">
          <Skeleton className="h-12" />
          {tested && <Skeleton className="h-12" />}
          {tested && <Skeleton className="h-12" />}
        </div>
      ) : (
        <ul>
          <Row
            to={`${base}/flashcard`}
            icon={<IconCards />}
            tone="butter"
            title={summary.cards > 0 ? `Ôn ${summary.cards} thẻ từ vựng` : 'Xem lại thẻ từ vựng'}
            note={summary.cards > 0 ? 'Đến hạn ôn hôm nay' : 'Hôm nay không còn thẻ đến hạn'}
          />
          {tested && summary.reviews > 0 && (
            <Row
              to={`${base}/luyen/on-lai`}
              icon={<IconRepeat />}
              tone="accent"
              title={`Làm lại ${summary.reviews} câu từng sai`}
              note="Đến hạn ôn hôm nay"
            />
          )}
          {tested && summary.weak && (
            <Row
              to={`${base}/luyen/the/${summary.weak.tag}`}
              icon={<IconTarget />}
              tone="brand"
              title={`Luyện ${tagLabel(program, summary.weak.tag)}`}
              note={`Phần yếu nhất: đúng ${percent(summary.weak.correct, summary.weak.n)}% trong 30 ngày`}
            />
          )}
          {tested && !summary.weak && (
            <Row
              to={`${base}/luyen`}
              icon={<IconTarget />}
              tone="brand"
              title="Luyện đề theo chủ đề"
              note="Làm thêm để Bé Cú tìm ra phần cần luyện"
            />
          )}
        </ul>
      )}
    </Card>
  );
}
