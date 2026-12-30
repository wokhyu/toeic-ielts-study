import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconCheck, IconChevronRight } from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { Card, EmptyState, ErrorBox, InfoHint, PageSkeleton, ProgressBar } from '../../components/ui.tsx';
import { percent } from '../../lib/streak.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { useBank } from './context.ts';
import { loadTopicTree, toTree, type TopicRow } from './data.ts';

/** With more subjects than this, the page shows one at a time. */
const SHOW_ALL_UP_TO = 2;

export function BankHomePage() {
  const { course, base } = useBank();
  const [picked, setPicked] = useState<string | null>(null);
  const load = useCallback(async () => toTree(await loadTopicTree(course)), [course]);
  const { data: tree, loading, error, reload } = useAsync(load);

  if (loading) return <PageSkeleton rows={5} />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!tree || tree.length === 0) {
    return (
      <EmptyState title="Ngân hàng câu hỏi đang trống">
        Câu hỏi của khóa này chưa được nhập. Quản trị viên xem hướng dẫn import trong README.
      </EmptyState>
    );
  }

  const topics = tree.flatMap((s) => s.chapters.flatMap((c) => c.topics));
  const seen = topics.reduce((n, t) => n + t.seen, 0);
  const right = topics.reduce((n, t) => n + t.correct, 0);
  const total = topics.reduce((n, t) => n + t.total, 0);
  const split = tree.length > SHOW_ALL_UP_TO;
  const subject = picked ?? String(tree[0].id);
  const shown = split ? tree.filter((s) => String(s.id) === subject) : tree;

  return (
    <div className="space-y-6">
      <Card>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-ink-soft">
          <p>
            Đã làm <b className="text-ink tabular-nums">{seen}</b>/{total} câu
          </p>
          {seen > 0 && (
            <p className="flex items-center gap-1">
              Đúng <b className="text-ink tabular-nums">{percent(right, seen)}%</b>
              <InfoHint label="tỉ lệ đúng">
                Số câu bạn đã từng làm đúng chia cho số câu đã làm. Làm càng nhiều câu thì con số này càng
                phản ánh đúng trình độ của bạn.
              </InfoHint>
            </p>
          )}
        </div>
        <ProgressBar value={percent(seen, total)} label="Số câu đã làm" />
      </Card>
      {split && (
        <Segmented
          label="Môn"
          value={subject}
          onChange={setPicked}
          options={tree.map((s) => ({ value: String(s.id), label: s.name }))}
        />
      )}
      {shown.map((s) => (
        <section key={s.id}>
          <h2 className={split ? 'sr-only' : 'mb-2 text-lg font-semibold tracking-tight text-ink'}>
            {s.name}
          </h2>
          <div className="grid items-start gap-3 lg:grid-cols-2">
            {s.chapters.map((c) => (
              <Card key={c.id} className="overflow-hidden !px-0 !pb-0">
                <h3 className="mb-2 px-4 font-semibold text-ink sm:px-5">{c.name}</h3>
                <ul className="divide-y divide-line border-t border-line">
                  {c.topics.map((t) => (
                    <TopicLink key={t.topic_id} topic={t} to={`${base}/chu-de/${t.topic_id}`} />
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function TopicLink({ topic: t, to }: { topic: TopicRow; to: string }) {
  const complete = t.total > 0 && t.seen >= t.total;
  return (
    <li>
      <Link
        to={to}
        className="flex min-h-14 items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-subtle sm:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{t.topic_name}</span>
          <span className="mt-1.5 flex items-center gap-2">
            <span className="w-24 shrink-0">
              <ProgressBar value={percent(t.seen, t.total)} label={`Đã làm ${t.seen}/${t.total} câu`} />
            </span>
            <span className="text-xs text-ink-muted tabular-nums">
              {t.seen}/{t.total} câu{t.seen > 0 && `, đúng ${t.correct}`}
            </span>
          </span>
        </span>
        {complete ? (
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ok-soft text-ok-ink">
            <IconCheck size={14} strokeWidth={3} />
            <span className="sr-only">Đã làm hết</span>
          </span>
        ) : (
          <IconChevronRight className="shrink-0 text-ink-faint" />
        )}
      </Link>
    </li>
  );
}
