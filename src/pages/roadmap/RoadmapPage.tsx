import { useRef, useState } from 'react';
import { IconCheck, IconChevronDown } from '../../components/icons.tsx';
import { Badge, Button, Card, ErrorBox, ProgressBar } from '../../components/ui.tsx';
import { frenchBooks, roadmaps } from '../../content/index.ts';
import type { Week } from '../../content/schema.ts';
import { DAY_NAMES, formatDayMonth, todayVN } from '../../lib/dates.ts';
import {
  groupByPhase,
  minutesOf,
  positionOn,
  tasksFor,
  weekCompletion,
  weekDays,
} from '../../lib/roadmap.ts';
import { percent } from '../../lib/streak.ts';
import { prefersReducedMotion } from '../../lib/theme.ts';
import { useRoadmap, useTaskProgress } from './context.ts';
import { TaskList } from './TaskList.tsx';
import { useTaskLinks, type TaskLinks } from './useTaskLinks.ts';
import { WeekFocus } from './WeekFocus.tsx';

export function RoadmapPage() {
  const { program, track, startDate, preview } = useRoadmap();
  const { done, toggle, error, reload } = useTaskProgress(program, !preview);
  const links = useTaskLinks(program, !preview);
  const current = useRef<HTMLDetailsElement>(null);
  if (!track) return null;

  const weeks = roadmaps[program];
  const doneIds = new Set(done.keys());
  const pos = startDate ? positionOn(startDate, todayVN(), weeks.length) : null;
  const currentWeek = pos?.status === 'in_progress' ? pos.week : null;
  const totals = weeks.map((w) => weekCompletion(w, track, doneIds));
  const doneCount = totals.reduce((n, c) => n + c.done, 0);
  const total = totals.reduce((n, c) => n + c.total, 0);

  return (
    <div className="space-y-6">
      {!preview && (
        <Card className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-64">
            <p className="mb-2 text-sm text-ink-soft">
              {currentWeek ? (
                <>
                  Đang ở <b className="text-ink">tuần {currentWeek}</b> trong {weeks.length} tuần, đã
                  xong{' '}
                </>
              ) : (
                'Đã xong '
              )}
              {doneCount}/{total} việc
            </p>
            <ProgressBar value={percent(doneCount, total)} label="Tiến độ cả lộ trình" />
          </div>
          {currentWeek && currentWeek > 3 && (
            <Button
              variant="soft"
              size="sm"
              onClick={() =>
                current.current?.scrollIntoView({
                  block: 'center',
                  behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                })
              }
            >
              Đến tuần {currentWeek}
            </Button>
          )}
        </Card>
      )}
      {error && <ErrorBox message={`Chưa tải được các việc đã tích. ${error}`} onRetry={reload} />}
      {program === 'french' && <FrenchBooks open={!currentWeek || currentWeek === 1} />}
      {groupByPhase(weeks).map((group) => (
        <section key={group.phase}>
          <h2 className="mb-2 font-semibold text-ink">{group.phase}</h2>
          <div className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-soft ring-1 ring-line">
            {group.weeks.map((w) => (
              <WeekRow
                key={w.week}
                ref={w.week === currentWeek ? current : undefined}
                week={w}
                isCurrent={w.week === currentWeek}
                completion={totals[weeks.indexOf(w)]}
                done={done}
                links={links}
                onToggle={preview ? undefined : (id) => void toggle(id)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function WeekRow({
  ref,
  week,
  isCurrent,
  completion,
  done,
  links,
  onToggle,
}: {
  ref?: React.Ref<HTMLDetailsElement>;
  week: Week;
  isCurrent: boolean;
  completion: { done: number; total: number };
  done: ReadonlyMap<string, string>;
  links?: TaskLinks;
  onToggle?: (taskId: string) => void;
}) {
  const { program, track, startDate, preview } = useRoadmap();
  const [open, setOpen] = useState(isCurrent);
  const complete = completion.total > 0 && completion.done === completion.total;

  return (
    <details
      ref={ref}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="group scroll-mt-20"
    >
      <summary
        className={`flex cursor-pointer list-none items-center gap-3 p-4 transition hover:bg-subtle [&::-webkit-details-marker]:hidden ${
          isCurrent ? 'bg-brand-soft/60' : ''
        }`}
      >
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${
            complete
              ? 'bg-ok text-on-solid'
              : isCurrent
                ? 'bg-brand text-on-solid'
                : 'bg-brand-soft text-brand-ink'
          }`}
        >
          {complete ? <IconCheck strokeWidth={3} /> : week.week}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-ink">Tuần {week.week}</span>
            {isCurrent && <Badge color="coral">Tuần này</Badge>}
            {week.days.some((d) => d.mock_test) && <Badge color="yellow">Thi thử</Badge>}
          </span>
          <span className="block text-sm text-ink-soft sm:truncate">
            {week.focus.vocab}
            {/* On a phone the vocabulary topic alone says which week this is. */}
            <span className="ml-3 hidden text-ink-muted sm:inline">{week.focus.grammar}</span>
          </span>
        </span>
        {!preview && (
          <span className="flex shrink-0 flex-col items-end gap-1.5">
            <span className="text-xs text-ink-muted tabular-nums">
              {completion.done}/{completion.total} việc
            </span>
            <span className="w-16 sm:w-28">
              <ProgressBar
                value={percent(completion.done, completion.total)}
                label={`Tiến độ tuần ${week.week}`}
              />
            </span>
          </span>
        )}
        <IconChevronDown className="shrink-0 text-ink-faint transition group-open:rotate-180" />
      </summary>
      {/* Filled only while open: 26 weeks of tasks at once would be a heavy page. */}
      {open && (
        <div className="space-y-5 border-t border-line p-4">
          <WeekFocus focus={week.focus} />
          {weekDays(week, track!, new Set(done.keys()), startDate).map((d) => {
            const tasks = tasksFor(week, d.day, track!);
            if (tasks.length === 0) return null;
            return (
              <section key={d.day}>
                <h3 className="mb-2 flex items-baseline gap-2 text-sm font-semibold text-ink">
                  {DAY_NAMES[d.day - 1]}
                  {d.date && !preview && `, ${formatDayMonth(d.date)}`}
                  <span className="font-normal text-ink-muted">{minutesOf(tasks)} phút</span>
                </h3>
                <TaskList
                  tasks={tasks}
                  done={done}
                  onToggle={onToggle}
                  program={preview ? undefined : program}
                  links={links}
                />
              </section>
            );
          })}
        </div>
      )}
    </details>
  );
}

function FrenchBooks({ open }: { open: boolean }) {
  return (
    <details
      open={open}
      className="group rounded-[var(--radius-card)] bg-surface shadow-soft ring-1 ring-line"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="flex-1 font-semibold text-ink">Sách dùng trong lộ trình</span>
        <IconChevronDown className="text-ink-faint transition group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">
        <p className="text-sm text-ink-soft">
          Cần hai cuốn đầu. Các cuốn còn lại chỉ mua khi thấy thiếu. Đây là sách có bản quyền, web không kèm
          file sách.
        </p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {frenchBooks.map((b) => (
            <li key={b.title} className="rounded-2xl bg-subtle p-3 text-sm">
              <p className="font-medium text-ink">{b.title}</p>
              <p className="text-xs text-ink-muted">
                {b.role}, {b.publisher}
              </p>
              <p className="mt-1 text-ink-soft">{b.use}</p>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
