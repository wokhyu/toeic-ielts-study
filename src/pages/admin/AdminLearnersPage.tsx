import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkline } from '../../components/charts/Sparkline.tsx';
import { IconChevronRight, IconClock, IconDownload, IconFlame } from '../../components/icons.tsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  InfoHint,
  PageSkeleton,
  selectClass,
} from '../../components/ui.tsx';
import { tagLabel } from '../../content/bank.ts';
import { daysBetween, formatDateVN, todayVN } from '../../lib/dates.ts';
import { downloadCsv, toCsv, type CsvColumn } from '../../lib/csv.ts';
import { percent } from '../../lib/streak.ts';
import { db } from '../../lib/supabase.ts';
import type { CourseId } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { CourseSwitch } from './CourseSwitch.tsx';
import { useAdminCourse } from './useAdminCourse.ts';

interface LearnerRow {
  user_id: string;
  display_name: string;
  email: string;
  track: string | null;
  start_date: string | null;
  last_active: string | null;
  current_streak: number;
  spark: number[];
  answers_30d: number;
  correct_30d: number;
  tasks_done: number;
  tasks_total: number;
  cards_30d: number;
  latest_mock: number | null;
  weakest_tag: string | null;
  weakest_n: number | null;
  weakest_correct: number | null;
}

/** Days since the learner last studied, or null if never. */
function idleDays(r: LearnerRow, today: string): number | null {
  return r.last_active ? daysBetween(r.last_active, today) : null;
}

type SortKey = 'name' | 'last' | 'answers' | 'accuracy' | 'progress' | 'mock';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'last', label: 'Học gần nhất' },
  { key: 'answers', label: 'Số câu' },
  { key: 'accuracy', label: 'Độ chính xác' },
  { key: 'progress', label: 'Tiến độ lộ trình' },
  { key: 'mock', label: 'Điểm thi thử' },
  { key: 'name', label: 'Tên' },
];

const IDLE_WARN = 5;

export function AdminLearnersPage() {
  const [courseParam, setCourse] = useAdminCourse(false);
  const course: CourseId = courseParam ?? 'toeic';
  const [sort, setSort] = useState<SortKey>('last');
  const today = todayVN();
  const load = useCallback(
    async () => unwrap(await db().rpc('admin_learners', { p_course: course })) as LearnerRow[],
    [course],
  );
  const { data, loading, error, reload } = useAsync(load);

  const rows = useMemo(() => {
    const list = [...(data ?? [])];
    const acc = (r: LearnerRow) => (r.answers_30d ? r.correct_30d / r.answers_30d : -1);
    const prog = (r: LearnerRow) => (r.tasks_total ? r.tasks_done / r.tasks_total : -1);
    const cmp: Record<SortKey, (a: LearnerRow, b: LearnerRow) => number> = {
      name: (a, b) => a.display_name.localeCompare(b.display_name, 'vi'),
      last: (a, b) => (b.last_active ?? '').localeCompare(a.last_active ?? ''),
      answers: (a, b) => b.answers_30d - a.answers_30d,
      accuracy: (a, b) => acc(b) - acc(a),
      progress: (a, b) => prog(b) - prog(a),
      mock: (a, b) => (b.latest_mock ?? -1) - (a.latest_mock ?? -1),
    };
    return list.sort(cmp[sort]);
  }, [data, sort]);

  const idle = rows.filter((r) => (idleDays(r, today) ?? Infinity) > IDLE_WARN);

  const exportCsv = () => {
    const columns: CsvColumn<LearnerRow>[] = [
      { label: 'Tên', value: (r) => r.display_name },
      { label: 'Email', value: (r) => r.email },
      { label: 'Nhánh', value: (r) => r.track },
      { label: 'Học gần nhất', value: (r) => r.last_active },
      { label: 'Chuỗi ngày', value: (r) => r.current_streak },
      { label: 'Hoạt động 14 ngày', value: (r) => r.spark.reduce((a, b) => a + b, 0) },
      { label: 'Câu đã làm 30 ngày', value: (r) => r.answers_30d },
      { label: 'Câu đúng 30 ngày', value: (r) => r.correct_30d },
      { label: 'Việc đã xong', value: (r) => r.tasks_done },
      { label: 'Tổng việc của nhánh', value: (r) => r.tasks_total },
      { label: 'Lượt ôn thẻ 30 ngày', value: (r) => r.cards_30d },
      { label: 'Điểm thi thử gần nhất', value: (r) => r.latest_mock },
      { label: 'Chủ điểm yếu nhất', value: (r) => (r.weakest_tag ? tagLabel(course, r.weakest_tag) : '') },
    ];
    downloadCsv(`hoc-vien-${course}-${today}.csv`, toCsv(rows, columns));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <CourseSwitch value={course} onChange={setCourse} />
        <div className="flex flex-1 items-center gap-2 sm:justify-end">
          <select
            className={`${selectClass} min-w-0 flex-1 sm:flex-none`}
            aria-label="Sắp xếp theo"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={exportCsv} disabled={rows.length === 0}>
            <IconDownload size={16} /> CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <PageSkeleton rows={5} />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : rows.length === 0 ? (
        <EmptyState title="Chưa có học viên nào được duyệt vào khóa này" />
      ) : (
        <>
          {idle.length > 0 && (
            <Card variant="soft" className="flex items-start gap-3 text-sm">
              <IconClock size={20} className="shrink-0 text-warn-ink" />
              <p className="text-ink">
                <b>{idle.length}</b> học viên đã nghỉ hơn {IDLE_WARN} ngày:{' '}
                {idle.map((r, i) => (
                  <span key={r.user_id}>
                    {i > 0 && ', '}
                    <Link
                      to={`/admin/nguoi-dung/${r.user_id}`}
                      state={{ from: `/admin/hoc-vien?khoa=${course}` }}
                      className="font-medium text-brand-ink underline underline-offset-2"
                    >
                      {r.display_name || r.email}
                    </Link>
                  </span>
                ))}
                . Nhắn hỏi thăm có thể giúp các bạn quay lại.
              </p>
            </Card>
          )}
          <LearnerList rows={rows} course={course} today={today} />
          <LearnerTable rows={rows} course={course} today={today} />
        </>
      )}
    </div>
  );
}

interface RowsProps {
  rows: LearnerRow[];
  course: CourseId;
  today: string;
}

function ActivityBadge({ row: r, today }: { row: LearnerRow; today: string }) {
  const idleFor = idleDays(r, today);
  if (idleFor === null) return <Badge>Chưa học</Badge>;
  if (idleFor > IDLE_WARN) {
    return (
      <Badge color="yellow">
        <IconClock size={12} /> Nghỉ {idleFor} ngày
      </Badge>
    );
  }
  if (r.current_streak <= 1) return null;
  return (
    <Badge color="coral">
      <IconFlame size={12} /> {r.current_streak} ngày
    </Badge>
  );
}

function trackText(r: LearnerRow, roadmap: boolean): string {
  return r.track ? `Nhánh ${r.track}` : roadmap ? 'Chưa xếp nhánh' : '';
}

/** Phones and tablets: one tappable row per learner with the numbers that matter most. */
function LearnerList({ rows, course, today }: RowsProps) {
  const roadmap = course !== 'on-tap-11';
  return (
    <Card className="overflow-hidden !p-0 lg:hidden">
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.user_id}>
            <Link
              to={`/admin/nguoi-dung/${r.user_id}`}
              state={{ from: `/admin/hoc-vien?khoa=${course}` }}
              className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-subtle"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-ink">{r.display_name || r.email}</span>
                  <ActivityBadge row={r} today={today} />
                </span>
                <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-muted tabular-nums">
                  {roadmap && <span>{trackText(r, roadmap)}</span>}
                  {roadmap && r.tasks_total > 0 && (
                    <span>Lộ trình {percent(r.tasks_done, r.tasks_total)}%</span>
                  )}
                  <span>
                    {r.answers_30d} câu
                    {r.answers_30d > 0 && `, đúng ${percent(r.correct_30d, r.answers_30d)}%`}
                  </span>
                  {r.latest_mock !== null && <span>Thi thử {r.latest_mock}</span>}
                </span>
              </span>
              <IconChevronRight className="shrink-0 text-ink-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function LearnerTable({ rows, course, today }: RowsProps) {
  const roadmap = course !== 'on-tap-11';
  return (
    <Card className="hidden !px-3 !py-2 lg:block">
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-ink-muted">
          <tr>
            <th className="p-2 font-medium">Học viên</th>
            <th className="p-2 font-medium">Học gần nhất</th>
            <th className="p-2 font-medium">
              14 ngày{' '}
              <InfoHint label="biểu đồ 14 ngày">
                Số lượt hoạt động mỗi ngày trong 14 ngày qua (câu hỏi, việc trong lộ trình, lượt ôn thẻ). Chấm
                màu là hôm nay.
              </InfoHint>
            </th>
            <th className="p-2 text-right font-medium">Câu (30 ngày)</th>
            <th className="p-2 text-right font-medium">Đúng</th>
            {roadmap && <th className="p-2 text-right font-medium">Lộ trình</th>}
            {roadmap && <th className="p-2 text-right font-medium">Thi thử</th>}
            <th className="p-2 font-medium">Cần luyện</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-t border-line">
          {rows.map((r) => (
            <tr key={r.user_id}>
              <td className="p-2">
                <Link
                  to={`/admin/nguoi-dung/${r.user_id}`}
                  state={{ from: `/admin/hoc-vien?khoa=${course}` }}
                  className="font-medium text-brand-ink hover:underline"
                >
                  {r.display_name || r.email}
                </Link>
                <div className="text-xs text-ink-muted">{trackText(r, roadmap)}</div>
              </td>
              <td className="space-y-0.5 p-2 whitespace-nowrap">
                {r.last_active && <div>{formatDateVN(r.last_active)}</div>}
                <ActivityBadge row={r} today={today} />
              </td>
              <td className="p-2">
                <Sparkline
                  values={r.spark}
                  label={`${r.spark.reduce((a, b) => a + b, 0)} lượt hoạt động trong 14 ngày`}
                />
              </td>
              <td className="p-2 text-right tabular-nums">{r.answers_30d}</td>
              <td className="p-2 text-right tabular-nums">
                {r.answers_30d ? `${percent(r.correct_30d, r.answers_30d)}%` : '–'}
              </td>
              {roadmap && (
                <td className="p-2 text-right whitespace-nowrap tabular-nums">
                  {r.tasks_total ? (
                    <>
                      {percent(r.tasks_done, r.tasks_total)}%
                      <span className="block text-xs text-ink-muted">
                        {r.tasks_done}/{r.tasks_total}
                      </span>
                    </>
                  ) : (
                    '–'
                  )}
                </td>
              )}
              {roadmap && <td className="p-2 text-right tabular-nums">{r.latest_mock ?? '–'}</td>}
              <td className="p-2">
                {r.weakest_tag ? (
                  <>
                    {tagLabel(course, r.weakest_tag)}
                    <span className="block text-xs text-ink-muted tabular-nums">
                      đúng {r.weakest_correct}/{r.weakest_n}
                    </span>
                  </>
                ) : (
                  '–'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
