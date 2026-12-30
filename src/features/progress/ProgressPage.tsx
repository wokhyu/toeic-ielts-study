import { useCallback, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Mascot } from '../../components/art/Mascot.tsx';
import { AccuracyBars, type AccuracyRow } from '../../components/charts/AccuracyBars.tsx';
import { Heatmap } from '../../components/charts/Heatmap.tsx';
import { ScoreTrend } from '../../components/charts/ScoreTrend.tsx';
import { Confetti } from '../../components/effects.tsx';
import {
  IconCalendar,
  IconChevronDown,
  IconClock,
  IconFlame,
  IconRepeat,
  IconTarget,
} from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { buttonClass } from '../../components/styles.ts';
import { Card, EmptyState, ErrorBox, InfoHint, PageSkeleton, StatTile } from '../../components/ui.tsx';
import { badgesFor } from '../../content/badges.ts';
import { tagLabel } from '../../content/bank.ts';
import { formatDateVN, toDateVN } from '../../lib/dates.ts';
import { targetScore } from '../../lib/scores.ts';
import { formatDuration, weakest } from '../../lib/stats.ts';
import { percent } from '../../lib/streak.ts';
import { db } from '../../lib/supabase.ts';
import { bankBase, type CourseId } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import type { Achievement, Progress } from './data.ts';

type Window = 'all' | '30d';

/** Rows of the accuracy-by-topic list before "Xem thêm". */
const FIRST_TAGS = 6;
const MAX_TAGS = 14;

/**
 * The "Tiến bộ" tab: what to practise next and accuracy with honest
 * uncertainty, then the study calendar, mock test trend and badges.
 * Admins reuse it for any learner via `userId`.
 */
export function ProgressPage({
  course,
  userId,
  track,
}: {
  course: CourseId;
  /** Another learner's id (admin view). Omit for the signed-in learner. */
  userId?: string;
  track?: string | null;
}) {
  const own = !userId;
  const [win, setWin] = useState<Window>('30d');

  const load = useCallback(async () => {
    // Award newly earned badges first, so the summary already lists them.
    const fresh = own
      ? (unwrap(await db().rpc('learner_achievements', { p_course: course })) as Achievement[]).filter(
          (a) => a.is_new,
        )
      : [];
    const progress = unwrap(
      await db().rpc('learner_progress', { p_course: course, p_user: userId ?? null }),
    ) as Progress;
    return { progress, fresh };
  }, [course, userId, own]);
  const { data, loading, error, reload } = useAsync(load);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;
  const { progress: p, fresh } = data;
  const t = p.totals;
  const roadmap = course !== 'on-tap-11';
  // French has no question bank, so there are no answers to measure.
  const hasBank = course !== 'french';
  const base = bankBase(course);

  const pick = (r: { n: number; correct: number; n_30d: number; correct_30d: number }) =>
    win === '30d' ? { n: r.n_30d, correct: r.correct_30d } : { n: r.n, correct: r.correct };

  const tagRows = p.by_tag
    .map((r) => ({ key: r.tag, label: tagLabel(course, r.tag), ...pick(r) }))
    .filter((r) => r.n > 0);
  const chapterRows = p.by_chapter
    .map((r) => ({ key: String(r.id), label: r.name, ...pick(r) }))
    .filter((r) => r.n > 0);
  // Tags are finer than Parts; on-tap-11 questions have none, so fall back to chapters.
  const weak = weakest(tagRows.length > 0 ? tagRows : chapterRows);
  const practiceLink = (row: AccuracyRow) =>
    tagRows.length > 0 ? (
      <Link
        to={`${base}/the/${row.key}`}
        aria-label={`Luyện ${row.label}`}
        className={buttonClass('soft', 'sm')}
      >
        Luyện
      </Link>
    ) : undefined;

  const answers = win === '30d' ? t.answers_30d : t.answers;
  const correct = win === '30d' ? t.correct_30d : t.correct;
  const empty = t.answers === 0 && t.tasks === 0 && t.cards === 0;
  const freshIds = new Set(fresh.map((f) => f.badge_id));
  const measured = hasBank && t.answers > 0;
  const scores = roadmap && p.mock_scores.length > 0;

  const calendar = (
    <Panel
      title="Lịch học"
      hintLabel="lịch học"
      hint="Mỗi ô là một ngày, mỗi cột là một tuần (thứ Hai ở trên cùng). Ô càng đậm thì hôm đó bạn làm càng nhiều: câu hỏi, việc trong lộ trình và lượt ôn thẻ đều được tính. Ô viền cam là hôm nay."
    >
      <Heatmap data={p.heatmap} today={p.today} />
    </Panel>
  );
  const badges = <Badges course={course} earned={p.badges} fresh={freshIds} />;

  return (
    <div className="space-y-4">
      {fresh.length > 0 && (
        <Card variant="hero" className="relative flex items-center gap-4 overflow-hidden">
          <Confetti fire={fresh.length} pieces={28} />
          <Mascot mood="cheer" size={72} decorative />
          <div>
            <p className="font-semibold text-ink">Bạn vừa nhận {fresh.length} huy hiệu mới!</p>
            <p className="text-sm text-ink-soft">
              {badgesFor(course)
                .filter((b) => freshIds.has(b.id))
                .map((b) => `${b.icon} ${b.name}`)
                .join(', ')}
            </p>
          </div>
        </Card>
      )}

      {empty && own && (
        <EmptyState title="Chưa có dữ liệu để tổng hợp" mood="happy">
          Làm vài câu luyện tập, tích một việc hoặc ôn flashcard, rồi quay lại đây để xem biểu đồ tiến bộ.
        </EmptyState>
      )}

      <div className={`grid grid-cols-2 gap-3 ${hasBank ? 'lg:grid-cols-4' : ''}`}>
        <StatTile
          label="Chuỗi ngày học"
          value={`${p.streak.current_streak} ngày`}
          note={`Dài nhất ${p.streak.longest_streak} ngày`}
          icon={<IconFlame />}
          tone="accent"
        />
        <StatTile
          label="Số ngày có học"
          value={p.streak.active_days}
          note={p.streak.last_day ? `Gần nhất ${formatDateVN(p.streak.last_day)}` : 'Chưa có'}
          icon={<IconCalendar />}
          tone="butter"
        />
        {hasBank && (
          <>
            <StatTile
              label={win === '30d' ? 'Tỉ lệ đúng 30 ngày' : 'Tỉ lệ đúng'}
              value={answers > 0 ? `${percent(correct, answers)}%` : '–'}
              note={`${correct}/${answers} câu`}
              icon={<IconTarget />}
              tone="brand"
            />
            <StatTile
              label="Thời gian mỗi câu"
              value={formatDuration(t.median_time_ms)}
              note="Trung vị khi luyện tập"
              icon={<IconClock />}
              tone="lilac"
            />
          </>
        )}
      </div>

      {own && t.due_reviews > 0 && (
        <Card variant="soft" className="flex items-center gap-3">
          <IconRepeat size={22} className="shrink-0 text-accent-ink" />
          <p className="min-w-0 flex-1 text-sm text-ink">
            <b>{t.due_reviews}</b> câu từng làm sai đã đến hạn ôn lại.
          </p>
          <Link to={`${base}/on-lai`} className={buttonClass('primary', 'sm')}>
            Ôn ngay
          </Link>
        </Card>
      )}

      {measured || scores ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="space-y-4">
            {measured && (
              <Segmented
                label="Tính tỉ lệ đúng trong"
                value={win}
                onChange={(v) => setWin(v)}
                options={[
                  { value: '30d', label: '30 ngày qua' },
                  { value: 'all', label: 'Từ trước tới nay' },
                ]}
              />
            )}
            {weak.length > 0 && (
              <Panel
                title="Cần luyện thêm"
                hintLabel="cách chọn phần cần luyện"
                hint="Chỉ xét các phần bạn đã làm từ 5 câu trở lên và đúng dưới 80%. Phần nào ngay cả ước lượng lạc quan nhất (đầu trên của khoảng tin cậy) vẫn thấp thì xếp lên trước."
              >
                <AccuracyBars rows={weak.map((r) => ({ ...r, action: own ? practiceLink(r) : undefined }))} />
              </Panel>
            )}
            {chapterRows.length > 0 && (
              <Panel
                title={roadmap ? 'Tỉ lệ đúng theo Part' : 'Tỉ lệ đúng theo chương'}
                hintLabel="khoảng tin cậy"
                hint="Thanh màu là tỉ lệ câu đúng. Vạch mảnh màu tối là khoảng tin cậy 95%: trình độ thật của bạn nhiều khả năng nằm trong khoảng này. Làm ít câu thì khoảng rộng, làm nhiều thì khoảng hẹp lại. Dưới 5 câu thì chưa vẽ."
              >
                <AccuracyBars rows={chapterRows} />
              </Panel>
            )}
            {tagRows.length > 0 && <TagAccuracy rows={[...tagRows].sort((a, b) => b.n - a.n)} />}
            {measured && answers === 0 && (
              <Card>
                <p className="text-sm text-ink-soft">
                  30 ngày qua chưa làm câu nào. Chọn "Từ trước tới nay" để xem kết quả cũ.
                </p>
              </Card>
            )}
            {scores && (
              <Panel title="Điểm thi thử">
                <ScoreTrend
                  program={course}
                  rows={p.mock_scores}
                  target={targetScore(course, track ?? null)}
                  height={240}
                />
              </Panel>
            )}
          </div>
          <div className="space-y-4">
            {calendar}
            {badges}
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {calendar}
          {badges}
        </div>
      )}
    </div>
  );
}

function Panel({
  title,
  hint,
  hintLabel,
  children,
}: {
  title: string;
  /** Longer explanation behind an "i" button. */
  hint?: string;
  hintLabel?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="font-semibold text-ink">{title}</h2>
        {hint && <InfoHint label={hintLabel ?? title}>{hint}</InfoHint>}
      </div>
      {children}
    </Card>
  );
}

function TagAccuracy({ rows }: { rows: AccuracyRow[] }) {
  const [all, setAll] = useState(false);
  const listed = rows.slice(0, MAX_TAGS);
  return (
    <Panel title="Tỉ lệ đúng theo chủ điểm">
      <AccuracyBars rows={all ? listed : listed.slice(0, FIRST_TAGS)} />
      {listed.length > FIRST_TAGS && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          aria-expanded={all}
          className={buttonClass('ghost', 'sm', 'mt-3 -mb-2 w-full')}
        >
          {all ? 'Thu gọn' : `Xem thêm ${listed.length - FIRST_TAGS} chủ điểm`}
          <IconChevronDown size={16} className={all ? 'rotate-180' : ''} />
        </button>
      )}
    </Panel>
  );
}

/** Earned badges first, newest on top; the rest say what it takes. */
function Badges({
  course,
  earned,
  fresh,
}: {
  course: CourseId;
  earned: Progress['badges'];
  fresh: ReadonlySet<string>;
}) {
  const at = new Map(earned.map((b) => [b.id, b.awarded_at]));
  const all = badgesFor(course);
  const sorted = [
    ...all.filter((b) => at.has(b.id)).sort((a, b) => (at.get(b.id) ?? '').localeCompare(at.get(a.id) ?? '')),
    ...all.filter((b) => !at.has(b.id)),
  ];
  return (
    <Card>
      <h2 className="mb-1 flex items-baseline justify-between gap-2 font-semibold text-ink">
        Huy hiệu
        <span className="text-sm font-normal text-ink-soft tabular-nums">
          {all.filter((b) => at.has(b.id)).length}/{all.length}
        </span>
      </h2>
      <ul className="divide-y divide-line">
        {sorted.map((b) => {
          const date = at.get(b.id);
          return (
            <li
              key={b.id}
              className={`flex items-center gap-3 py-2.5 ${fresh.has(b.id) ? 'animate-pop' : ''}`}
            >
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl ${
                  date ? 'bg-butter-soft ring-1 ring-butter/50' : 'bg-muted'
                }`}
                aria-hidden="true"
              >
                <span className={date ? '' : 'opacity-40 grayscale'}>{b.icon}</span>
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-medium ${date ? 'text-ink' : 'text-ink-soft'}`}>
                  {b.name}
                </span>
                <span className="block text-xs text-ink-muted">
                  {date ? `Đạt ngày ${formatDateVN(toDateVN(date))}` : b.description}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
