import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconCheck, IconChevronDown, IconX } from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { buttonClass } from '../../components/styles.ts';
import { Badge, Card, ErrorBox, InfoHint, Skeleton } from '../../components/ui.tsx';
import { tagLabel } from '../../content/bank.ts';
import { isProgram, roadmaps } from '../../content/index.ts';
import type { Program, Task, Track } from '../../content/schema.ts';
import { listSubmissions, promptTitle, testPart } from '../../features/productive/data.ts';
import { ProgressPage } from '../../features/progress/ProgressPage.tsx';
import { tasksFor } from '../../lib/roadmap.ts';
import { formatDateVN, toDateVN } from '../../lib/dates.ts';
import { formatBand } from '../../lib/ielts.ts';
import { formatDuration } from '../../lib/stats.ts';
import { db } from '../../lib/supabase.ts';
import type { CourseId } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { BankSummary, RoadmapSummary } from './CourseSummary.tsx';
import type { LearnerDetail } from './learner-detail.ts';
import { ADMIN_COURSES } from './useAdminCourse.ts';

/**
 * Detailed analysis of one learner for the admin: where they stand in a course,
 * the learner's own progress tab, the roadmap as a week by skill grid, their
 * Writing and Speaking work, and their latest answers. Opens on `first`, the course
 * the admin was looking at.
 */
export function LearnerInsights({ detail, first }: { detail: LearnerDetail; first: CourseId | null }) {
  const { user } = detail;
  const approved = ADMIN_COURSES.flatMap((c) =>
    user.enrollments.filter((e) => e.course_id === c.id && e.status === 'approved'),
  );
  const [picked, setPicked] = useState(first);
  const enrollment = approved.find((e) => e.course_id === picked) ?? approved[0];
  if (!enrollment) return null;
  const course = enrollment.course_id;
  const done = new Set(detail.tasks.map((t) => t.task_id));

  return (
    <section className="space-y-4" aria-labelledby="phan-tich">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2">
        <h2 id="phan-tich" className="text-lg font-semibold text-ink">
          Kết quả học tập
        </h2>
        {approved.length > 1 && (
          <Segmented
            label="Khóa học"
            value={course}
            onChange={(c) => setPicked(c)}
            options={approved.map((e) => ({
              value: e.course_id,
              label: ADMIN_COURSES.find((c) => c.id === e.course_id)?.label ?? e.course_id,
            }))}
          />
        )}
      </div>
      {isProgram(course) ? (
        <RoadmapSummary
          program={course}
          detail={detail}
          track={enrollment.track}
          startDate={enrollment.start_date}
        />
      ) : (
        <BankSummary detail={detail} />
      )}
      <ProgressPage key={course} course={course} userId={user.id} track={enrollment.track} />
      {isProgram(course) && enrollment.track && (
        <WeekSkillGrid program={course} track={enrollment.track} done={done} />
      )}
      {course === 'ielts' && <LearnerSubmissions userId={user.id} />}
      {course !== 'french' && <RecentAnswers key={`answers-${course}`} userId={user.id} course={course} />}
    </section>
  );
}

const SKILL_LABEL: Record<Task['skill'], string> = {
  listening: 'Nghe',
  reading: 'Đọc',
  writing: 'Viết',
  speaking: 'Nói',
  grammar: 'Ngữ pháp',
  vocab: 'Từ vựng',
  mock: 'Kiểm tra',
};
const LEVEL = ['bg-muted', 'bg-heat-1', 'bg-heat-2', 'bg-heat-3', 'bg-heat-4'];

interface Cell {
  done: number;
  total: number;
}

/** Share of each week's tasks done, in total and by skill: shows which kind of work a learner skips. */
function WeekSkillGrid({ program, track, done }: { program: Program; track: Track; done: Set<string> }) {
  const weeks = roadmaps[program].map((w) => {
    const all: Cell = { done: 0, total: 0 };
    const bySkill = new Map<Task['skill'], Cell>();
    for (const t of w.days.flatMap((d) => tasksFor(w, d.day, track))) {
      const cell = bySkill.get(t.skill) ?? { done: 0, total: 0 };
      bySkill.set(t.skill, cell);
      for (const c of [cell, all]) {
        c.total += 1;
        if (done.has(t.id)) c.done += 1;
      }
    }
    return { week: w.week, all, bySkill };
  });
  const skills = (Object.keys(SKILL_LABEL) as Task['skill'][]).filter((s) =>
    weeks.some((w) => w.bySkill.has(s)),
  );
  const rows = [
    { key: 'all', label: 'Cả tuần', cells: weeks.map((w): Cell | undefined => w.all) },
    ...skills.map((s) => ({ key: s, label: SKILL_LABEL[s], cells: weeks.map((w) => w.bySkill.get(s)) })),
  ];

  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <h3 className="font-semibold text-ink">Việc đã xong theo tuần và kỹ năng</h3>
        <InfoHint label="lưới tuần và kỹ năng">
          Mỗi ô là phần việc đã tích của một kỹ năng trong một tuần, ô càng đậm thì xong càng nhiều. Một hàng
          nhạt hoặc trống cho thấy học viên hay bỏ qua kỹ năng đó.
        </InfoHint>
      </div>
      <div className="scroll-fade overflow-x-auto">
        <table className="text-xs">
          <thead>
            <tr>
              <td />
              {weeks.map((w) => (
                <th key={w.week} scope="col" className="px-0.5 pb-1 font-normal text-ink-muted tabular-nums">
                  <span aria-hidden="true">{w.week}</span>
                  <span className="sr-only">Tuần {w.week}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th
                  scope="row"
                  className={`pr-3 text-left whitespace-nowrap ${r.key === 'all' ? 'pb-2 font-medium text-ink' : 'font-normal text-ink-soft'}`}
                >
                  {r.label}
                </th>
                {r.cells.map((c, i) => {
                  if (!c || c.total === 0) return <td key={weeks[i].week} />;
                  const level = c.done === 0 ? 0 : Math.min(4, Math.ceil((c.done / c.total) * 4));
                  const text = `Tuần ${weeks[i].week}, ${r.label.toLowerCase()}: xong ${c.done}/${c.total} việc`;
                  return (
                    <td key={weeks[i].week} className={`p-0.5 ${r.key === 'all' ? 'pb-2' : ''}`}>
                      <span
                        className={`block h-5 w-6 rounded ${LEVEL[level]}`}
                        title={text}
                        aria-label={text}
                        role="img"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

interface AnswerRow {
  id: number;
  created_at: string;
  mode: 'practice' | 'review' | 'exam' | 'mock';
  response: unknown;
  is_correct: boolean | null;
  time_ms: number | null;
  ot_questions: { id: number; ext_id: string | null; stem_html: string; tags: string[] | null } | null;
}

const MODE: Record<AnswerRow['mode'], string> = {
  practice: 'Luyện tập',
  review: 'Ôn lại',
  exam: 'Bài thi',
  mock: 'Thi thử',
};

function plain(html: string, max = 90): string {
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function responseText(r: unknown): string {
  if (r === null || r === undefined) return '(bỏ trống)';
  if (typeof r === 'string') return r;
  if (typeof r === 'object')
    return Object.entries(r as Record<string, boolean>)
      .map(([k, v]) => `${k}:${v ? 'Đ' : 'S'}`)
      .join(' ');
  return String(r);
}

/** Answers listed before "Xem thêm". */
const FIRST_ANSWERS = 8;

function RowsSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Đang tải…</span>
      <Skeleton className="h-10" />
      <Skeleton className="h-10" />
      <Skeleton className="h-10" />
    </div>
  );
}

function answeredAt(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function RecentAnswers({ userId, course }: { userId: string; course: CourseId }) {
  const load = useCallback(
    async () =>
      unwrap(
        await db()
          .from('ot_responses')
          .select(
            'id, created_at, mode, response, is_correct, time_ms, ot_questions(id, ext_id, stem_html, tags)',
          )
          .eq('user_id', userId)
          .eq('course_id', course)
          .order('created_at', { ascending: false })
          .limit(40),
      ) as unknown as AnswerRow[],
    [userId, course],
  );
  const { data, loading, error, reload } = useAsync(load);
  const [all, setAll] = useState(false);
  const rows = data ?? [];

  return (
    <Card>
      <h3 className="mb-1 font-semibold text-ink">Câu trả lời gần nhất</h3>
      {loading ? (
        <RowsSkeleton />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-soft">Chưa có câu trả lời nào được ghi lại.</p>
      ) : (
        <>
          <ol className="divide-y divide-line text-sm">
            {(all ? rows : rows.slice(0, FIRST_ANSWERS)).map((a) => (
              <AnswerItem key={a.id} answer={a} course={course} />
            ))}
          </ol>
          {rows.length > FIRST_ANSWERS && (
            <button
              type="button"
              onClick={() => setAll((x) => !x)}
              aria-expanded={all}
              className={buttonClass('ghost', 'sm', 'mt-2 -mb-2 w-full')}
            >
              {all ? 'Thu gọn' : `Xem thêm ${rows.length - FIRST_ANSWERS} câu`}
              <IconChevronDown size={16} className={all ? 'rotate-180' : ''} />
            </button>
          )}
        </>
      )}
    </Card>
  );
}

function AnswerItem({ answer: a, course }: { answer: AnswerRow; course: CourseId }) {
  const q = a.ot_questions;
  const verdict = a.is_correct === null ? 'Không chấm' : a.is_correct ? 'Đúng' : 'Sai';
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span
        role="img"
        aria-label={verdict}
        title={verdict}
        className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${
          a.is_correct === null
            ? 'bg-muted text-ink-muted'
            : a.is_correct
              ? 'bg-ok-soft text-ok-ink'
              : 'bg-bad-soft text-bad-ink'
        }`}
      >
        {a.is_correct ? (
          <IconCheck size={13} strokeWidth={3} />
        ) : a.is_correct === false ? (
          <IconX size={13} strokeWidth={3} />
        ) : (
          '–'
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-ink">
          {plain(q?.stem_html ?? '') || `Câu ${q?.ext_id ?? q?.id ?? ''}`}{' '}
          <span className="text-ink-soft">(trả lời: {responseText(a.response)})</span>
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
          <time dateTime={a.created_at}>{answeredAt(a.created_at)}</time>
          <span>{MODE[a.mode]}</span>
          {Boolean(a.time_ms) && <span>{formatDuration(a.time_ms)}</span>}
          {(q?.tags ?? []).slice(0, 2).map((t) => (
            <span key={t}>{tagLabel(course, t)}</span>
          ))}
        </p>
      </div>
    </li>
  );
}

/** The learner's IELTS Writing and Speaking work, with the classmates' band. */
function LearnerSubmissions({ userId }: { userId: string }) {
  const load = useCallback(
    async () => (await listSubmissions('all')).filter((s) => s.user_id === userId),
    [userId],
  );
  const { data, loading, error, reload } = useAsync(load);
  const rows = data ?? [];
  return (
    <Card>
      <h3 className="mb-1 font-semibold text-ink">Bài Writing và Speaking</h3>
      {loading ? (
        <RowsSkeleton />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-soft">Chưa nộp bài nào.</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {rows.map((s) => (
            <li key={s.id}>
              <Link
                to={`/c/ielts/bai/${s.id}`}
                className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-subtle"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">{promptTitle(s.kind, s.prompt_id)}</span>
                  <span className="flex flex-wrap gap-x-3 text-xs text-ink-muted">
                    <span>{testPart(s.kind, s.prompt_id)}</span>
                    <span>{formatDateVN(toDateVN(s.created_at))}</span>
                    {s.kind === 'writing' && <span>{s.word_count} từ</span>}
                    {!s.shared && <span>Không chia sẻ</span>}
                  </span>
                </span>
                <Badge color={s.peer_overall === null ? 'gray' : 'blue'}>
                  {s.peer_overall === null ? 'Chưa ai chấm' : `Band ${formatBand(s.peer_overall)}`}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
