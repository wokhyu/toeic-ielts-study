import { useState } from 'react';
import { Mascot } from '../../components/art/Mascot.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconChevronLeft, IconChevronRight, IconFlame } from '../../components/icons.tsx';
import { iconButtonClass } from '../../components/styles.ts';
import {
  Button,
  Card,
  EmptyState,
  ErrorBox,
  PageSkeleton,
  ProgressBar,
  selectClass,
} from '../../components/ui.tsx';
import { roadmaps } from '../../content/index.ts';
import type { Task } from '../../content/schema.ts';
import { useAuth } from '../../lib/auth-context.ts';
import {
  addDays,
  DAY_NAMES,
  daysBetween,
  formatDateVN,
  formatDayMonth,
  nextMonday,
  todayVN,
} from '../../lib/dates.ts';
import { minutesOf, phaseName, positionOn, tasksFor, weekCompletion, weekDays } from '../../lib/roadmap.ts';
import { percent } from '../../lib/streak.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { useRoadmap, useTaskProgress } from './context.ts';
import { TaskList } from './TaskList.tsx';
import { TodaySuggestions } from './TodaySuggestions.tsx';
import { useTaskLinks } from './useTaskLinks.ts';
import { useTodaySummary } from './useTodaySummary.ts';
import { WeekFocus } from './WeekFocus.tsx';
import { WeekStrip } from './WeekStrip.tsx';

/** "Còn 4 trong 7 việc, khoảng 75 phút" */
function remaining(tasks: Task[], done: ReadonlyMap<string, string>): string {
  const left = tasks.filter((t) => !done.has(t.id));
  if (left.length === 0) return `Đã xong cả ${tasks.length} việc`;
  const count =
    left.length === tasks.length ? `${tasks.length} việc` : `Còn ${left.length} trong ${tasks.length} việc`;
  return `${count}, khoảng ${minutesOf(left)} phút`;
}

export function TodayPage() {
  const { program, track, startDate: savedStart, preview } = useRoadmap();
  const { done, toggle, error, loading, reload } = useTaskProgress(program, !preview);
  const links = useTaskLinks(program, !preview);
  const today = todayVN();
  const weeks = roadmaps[program];
  const startDate = savedStart ?? (preview ? nextMonday(today) : null);
  const pos = startDate ? positionOn(startDate, today, weeks.length) : null;
  const now = { week: pos?.week ?? 1, day: pos?.status === 'in_progress' ? pos.day : 1 };
  const [selected, setSelected] = useState(now);
  const summary = useTodaySummary(program, now.week, today, !preview);

  if (!track) return null;
  if (!startDate || !pos) return <PickStart />;
  if (loading && done.size === 0) return <PageSkeleton />;

  const started = pos.status === 'in_progress';
  const week = weeks[selected.week - 1];
  const doneIds = new Set(done.keys());
  const days = weekDays(week, track, doneIds, startDate);
  const day = days[selected.day - 1];
  const isToday = started && day.date === today;
  const tasks = tasksFor(week, selected.day, track);
  const complete = day.total > 0 && day.done === day.total;
  const completion = weekCompletion(week, track, doneIds);
  const goToWeek = (w: number) => setSelected({ week: w, day: started && w === now.week ? now.day : 1 });

  const tick = async (id: string) => {
    const saved = await toggle(id);
    // The first task of the day extends the streak.
    if (saved && summary.data && summary.data.lastDay !== today) summary.reload();
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 space-y-4">
        {pos.status === 'not_started' && !preview && (
          <Card variant="hero" className="flex items-center gap-3">
            <Mascot mood="happy" size={56} decorative />
            <p className="text-sm">
              Lộ trình bắt đầu ngày <b>{formatDateVN(startDate)}</b>, còn {daysBetween(today, startDate)}{' '}
              ngày. Trong lúc chờ, bạn có thể xem trước việc của tuần 1.
            </p>
          </Card>
        )}
        {pos.status === 'finished' && (
          <Card variant="hero" className="flex items-center gap-3">
            <Mascot mood="cheer" size={56} decorative />
            <p className="text-sm">
              Bạn đã đi hết {weeks.length} tuần, giỏi quá! Việc nào còn dở vẫn làm bù được ở các tuần bên
              dưới.
            </p>
          </Card>
        )}

        <Card>
          <div className="flex items-center">
            <button
              type="button"
              aria-label="Tuần trước"
              disabled={selected.week === 1}
              onClick={() => goToWeek(selected.week - 1)}
              className={`-ml-2 ${iconButtonClass}`}
            >
              <IconChevronLeft />
            </button>
            <select
              className={`min-w-0 ${selectClass} font-semibold`}
              aria-label="Chọn tuần"
              value={selected.week}
              onChange={(e) => goToWeek(Number(e.target.value))}
            >
              {weeks.map((w) => (
                <option key={w.week} value={w.week}>
                  Tuần {w.week}/{weeks.length}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Tuần sau"
              disabled={selected.week === weeks.length}
              onClick={() => goToWeek(selected.week + 1)}
              className={iconButtonClass}
            >
              <IconChevronRight />
            </button>
            {summary.data && summary.data.streak > 0 && (
              <p className="ml-auto flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-accent-ink">
                <IconFlame />
                <span aria-hidden>
                  {summary.data.streak}
                  <span className="hidden min-[23rem]:inline"> ngày</span>
                  <span className="hidden sm:inline"> liền</span>
                </span>
                <span className="sr-only">Học {summary.data.streak} ngày liền</span>
              </p>
            )}
          </div>
          <WeekStrip
            days={days}
            today={started ? today : null}
            selected={selected.day}
            onSelect={(d) => setSelected({ ...selected, day: d })}
          />
          <div className="mt-4 flex items-center gap-3">
            <ProgressBar
              value={percent(completion.done, completion.total)}
              label={`Tiến độ tuần ${selected.week}`}
            />
            <span className="shrink-0 text-sm text-ink-soft tabular-nums">
              {completion.done}/{completion.total} việc cả tuần
            </span>
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-ink">
                {isToday ? 'Việc hôm nay' : `${DAY_NAMES[selected.day - 1]}, ${formatDayMonth(day.date!)}`}
              </h2>
              {tasks.length > 0 && <p className="text-sm text-ink-soft">{remaining(tasks, done)}</p>}
            </div>
            {started && !isToday && (
              <Button variant="soft" size="sm" onClick={() => setSelected(now)}>
                Về hôm nay
              </Button>
            )}
          </div>
          {error && (
            <div className="mb-3">
              <ErrorBox message={`Chưa tải được các việc đã tích. ${error}`} onRetry={reload} />
            </div>
          )}
          {complete && (
            <div className="mb-3 flex animate-rise items-center gap-3 rounded-2xl bg-ok-soft p-4">
              <Mascot mood="cheer" size={64} decorative />
              <div>
                <p className="font-semibold text-ink">
                  {isToday ? 'Xong hết việc hôm nay rồi!' : 'Ngày này đã xong hết.'}
                </p>
                {isToday && <Tomorrow date={addDays(today, 1)} startDate={startDate} />}
              </div>
            </div>
          )}
          {tasks.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl bg-subtle p-4">
              <Mascot mood="sleepy" size={56} decorative />
              <p className="text-sm text-ink-soft">
                Chủ nhật nghỉ, đó cũng là một phần của lộ trình.
                {isToday &&
                  completion.done < completion.total &&
                  ` Nếu muốn học bù, tuần này còn ${completion.total - completion.done} việc: chọn ngày có việc chưa xong ở trên.`}
              </p>
            </div>
          ) : (
            <TaskList
              tasks={tasks}
              done={done}
              onToggle={preview ? undefined : (id) => void tick(id)}
              program={preview ? undefined : program}
              links={links}
              highlightNext
            />
          )}
          {selected.day === 6 && (
            <p className="mt-3 text-sm text-ink-muted">
              {week.days[5].mock_test
                ? 'Thứ 7 tuần này có bài thi thử. Nếu bận, dời sang Chủ nhật, đừng bỏ.'
                : program === 'french'
                  ? 'Thứ 7 là buổi nói và ôn tập, có thể bỏ qua nếu bận.'
                  : 'Thứ 7 là buổi học nhóm, có thể bỏ qua nếu bận.'}
            </p>
          )}
        </Card>
      </div>

      <div className="min-w-0 space-y-4">
        {/* Suggestions are optional: if they cannot be loaded, the tasks still work. */}
        {!preview && !summary.error && <TodaySuggestions program={program} summary={summary.data} />}
        <Card>
          <h2 className="font-semibold text-ink">Tuần {selected.week} học gì</h2>
          <p className="mb-3 text-sm text-ink-soft">{phaseName(week.phase)}</p>
          <WeekFocus focus={week.focus} narrow />
        </Card>
      </div>
    </div>
  );
}

function Tomorrow({ date, startDate }: { date: string; startDate: string }) {
  const { program, track } = useRoadmap();
  const weeks = roadmaps[program];
  const next = positionOn(startDate, date, weeks.length);
  if (next.status === 'finished') return null;
  const tasks = tasksFor(weeks[next.week - 1], next.day, track!);
  return (
    <p className="text-sm text-ink-soft">
      {tasks.length > 0
        ? `Ngày mai có ${tasks.length} việc, khoảng ${minutesOf(tasks)} phút.`
        : 'Ngày mai là Chủ nhật, nghỉ ngơi nhé.'}
    </p>
  );
}

/** Asks for the Monday the roadmap counts from. */
function PickStart() {
  const { program } = useRoadmap();
  const { refresh } = useAuth();
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = todayVN();
  const next = nextMonday(today);
  const current = addDays(next, -7);

  const start = async (date: string) => {
    setBusy(true);
    setError(null);
    const { error: err } = await db()
      .from('enrollments')
      // French has no entry test to set the track, so starting the course does.
      .update(program === 'french' ? { start_date: date, track: 'A' } : { start_date: date })
      .eq('course_id', program);
    if (err) {
      setError(errorMessage(err));
      setBusy(false);
      return;
    }
    toast(`Lộ trình tính từ thứ Hai ${formatDateVN(date)}`);
    await refresh();
  };

  return (
    <EmptyState
      title="Sẵn sàng bắt đầu chưa?"
      mood="cheer"
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button disabled={busy} onClick={() => void start(next)}>
            {next === today ? 'Bắt đầu hôm nay' : `Từ thứ Hai ${formatDayMonth(next)}`}
          </Button>
          {next !== today && (
            <Button variant="secondary" disabled={busy} onClick={() => void start(current)}>
              Ngay tuần này
            </Button>
          )}
        </div>
      }
    >
      <p>Lộ trình {roadmaps[program].length} tuần chia việc theo từng ngày, mỗi tuần bắt đầu vào thứ Hai.</p>
      {error && (
        <div className="mt-3 text-left">
          <ErrorBox message={error} />
        </div>
      )}
    </EmptyState>
  );
}
