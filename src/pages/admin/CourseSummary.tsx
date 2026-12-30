import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, ProgressBar } from '../../components/ui.tsx';
import { roadmaps, trackInfo, vocab } from '../../content/index.ts';
import type { Program, Track } from '../../content/schema.ts';
import { formatDateVN, todayVN, toDateVN } from '../../lib/dates.ts';
import { allTasks, positionOn } from '../../lib/roadmap.ts';
import { toTen } from '../../lib/scores.ts';
import { percent } from '../../lib/streak.ts';
import type { MockScore, PlacementResult } from '../../lib/types.ts';
import type { LearnerDetail } from './learner-detail.ts';

function Facts({ children }: { children: ReactNode }) {
  return <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-4">{children}</dl>;
}

function Fact({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="text-lg font-semibold text-ink">{value}</dd>
      {note && <dd className="text-xs text-ink-muted">{note}</dd>}
    </div>
  );
}

const PART_NAMES = [
  ['listening', 'Nghe'],
  ['reading', 'Đọc'],
  ['writing', 'Viết'],
  ['speaking', 'Nói'],
] as const;

function placementText(p: PlacementResult): string {
  const date = formatDateVN(toDateVN(p.taken_at));
  return p.source === 'test'
    ? `đúng ${p.correct_count}/${p.total} câu, xếp nhánh ${p.track}, ngày ${date}`
    : `điểm thi thật ${p.real_score}, xếp nhánh ${p.track}, ngày ${date}`;
}

/** Where a learner stands on a roadmap: position, cards, placement and mock test parts. */
export function RoadmapSummary({
  program,
  detail,
  track,
  startDate,
}: {
  program: Program;
  detail: LearnerDetail;
  track: Track | null;
  startDate: string | null;
}) {
  const today = todayVN();
  const weeks = roadmaps[program];
  const done = new Set(detail.tasks.filter((t) => t.course_id === program).map((t) => t.task_id)).size;
  const placement = detail.placements.find((p) => p.course_id === program);
  const mocks = detail.mocks.filter((m) => m.course_id === program);
  const cards = detail.cards.filter((c) => c.course_id === program);
  const due = cards.filter((c) => c.due_date <= today).length;
  const total = track ? allTasks(weeks, track).length : 0;
  const position = startDate ? positionOn(startDate, today, weeks.length) : null;
  const target = track ? trackInfo(program, track)?.target : undefined;

  return (
    <Card>
      <h3 className="font-semibold text-ink">Lộ trình</h3>
      {track ? (
        <>
          <p className="mb-2 text-sm text-ink-soft">
            {program === 'french' ? 'Một lộ trình chung' : `Nhánh ${track}`}
            {target && `, mục tiêu ${target}`}
          </p>
          <ProgressBar value={percent(done, total)} label="Đã xong trên cả lộ trình" />
          <Facts>
            <Fact label="Đã xong" value={`${percent(done, total)}%`} note={`${done}/${total} việc`} />
            <Fact
              label="Đang ở"
              value={
                !position
                  ? 'Chưa chọn ngày'
                  : position.status === 'not_started'
                    ? 'Chưa bắt đầu'
                    : position.status === 'finished'
                      ? 'Đã hết lộ trình'
                      : `Tuần ${position.week}`
              }
              note={startDate && `Bắt đầu ${formatDateVN(startDate)}`}
            />
            <Fact
              label="Thẻ đã học"
              value={`${cards.filter((c) => c.reps > 0).length}/${vocab[program].length}`}
              note={`${due} thẻ đến hạn`}
            />
            <Fact
              label="Thi thử gần nhất"
              value={mocks[0]?.total ?? '–'}
              note={mocks[0] ? formatDateVN(mocks[0].taken_at) : 'Chưa có điểm'}
            />
          </Facts>
        </>
      ) : (
        <p className="mt-1 text-sm text-ink-soft">Chưa xếp nhánh nên chưa có tiến độ lộ trình.</p>
      )}
      {program !== 'french' && (
        <p className="mt-4 border-t border-line pt-3 text-sm text-ink-soft">
          <span className="font-medium text-ink">Bài test đầu vào:</span>{' '}
          {placement ? placementText(placement) : 'chưa làm'}
        </p>
      )}
      {mocks.length > 0 && <MockParts mocks={mocks} />}
    </Card>
  );
}

/** Mock tests by part, newest first: the total alone hides which skill holds a learner back. */
function MockParts({ mocks }: { mocks: MockScore[] }) {
  const parts = PART_NAMES.filter(([key]) => mocks.some((m) => m[key] !== null));
  return (
    <div className="scroll-fade mt-3 overflow-x-auto border-t border-line pt-3">
      <table className="w-full text-sm tabular-nums">
        <caption className="pb-1 text-left font-medium text-ink">Điểm thi thử theo phần</caption>
        <thead className="text-xs text-ink-muted">
          <tr>
            <th className="py-1 pr-3 text-left font-medium">Ngày</th>
            {parts.map(([key, label]) => (
              <th key={key} className="px-2 py-1 text-right font-medium">
                {label}
              </th>
            ))}
            <th className="py-1 pl-2 text-right font-medium">Tổng</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-t border-line">
          {mocks.map((m) => (
            <tr key={m.id}>
              <td className="py-1.5 pr-3 whitespace-nowrap text-ink">
                {formatDateVN(m.taken_at)}
                {m.week && <span className="ml-2 text-xs text-ink-muted">Tuần {m.week}</span>}
              </td>
              {parts.map(([key]) => (
                <td key={key} className="px-2 py-1.5 text-right text-ink-soft">
                  {m[key] ?? '–'}
                </td>
              ))}
              <td className="py-1.5 pl-2 text-right font-semibold text-ink">{m.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The same for the on-tap-11 question bank, which has no roadmap. */
export function BankSummary({ detail }: { detail: LearnerDetail }) {
  const { ot } = detail;
  return (
    <Card>
      <h3 className="font-semibold text-ink">Ngân hàng câu hỏi</h3>
      <Facts>
        <Fact label="Câu đã làm" value={ot.seen} />
        <Fact
          label="Từng làm đúng"
          value={ot.seen > 0 ? `${percent(ot.correct, ot.seen)}%` : '–'}
          note={`${ot.correct} câu`}
        />
        <Fact label="Học gần nhất" value={ot.lastSeen ? formatDateVN(toDateVN(ot.lastSeen)) : '–'} />
        <Fact label="Bài thi đã nộp" value={ot.attempts.length} />
      </Facts>
      {ot.bySubject.length > 0 && (
        <ul className="mt-4 space-y-1.5 border-t border-line pt-3 text-sm">
          {ot.bySubject.map((s) => (
            <li key={s.name} className="flex justify-between gap-3">
              <span className="text-ink">{s.name}</span>
              <span className="text-ink-soft tabular-nums">
                đúng {s.correct}/{s.seen} câu
              </span>
            </li>
          ))}
        </ul>
      )}
      {ot.attempts.length > 0 && (
        <div className="mt-4 border-t border-line pt-3 text-sm">
          <h4 className="font-medium text-ink">Điểm các bài thi</h4>
          <ul className="mt-2 flex flex-wrap gap-2">
            {ot.attempts.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/c/on-tap-11/ket-qua/${a.id}`}
                  className="flex min-h-11 items-center gap-2 rounded-xl px-3 ring-1 ring-line-strong transition hover:bg-subtle"
                >
                  <b className="text-ink tabular-nums">{toTen(a.score, a.max_score)}</b>
                  <span className="text-xs text-ink-muted">{formatDateVN(toDateVN(a.submitted_at))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
