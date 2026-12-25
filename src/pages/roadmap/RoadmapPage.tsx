import { Badge, Card, ProgressBar } from '../../components/ui.tsx';
import { frenchBooks, roadmaps } from '../../content/index.ts';
import { minutesOf, tasksFor, weekCompletion } from '../../lib/roadmap.ts';
import { percent } from '../../lib/streak.ts';
import { useRoadmap, useTaskProgress } from './context.ts';
import { TaskList } from './TaskList.tsx';
import { WeekFocus } from './WeekFocus.tsx';
import { useTaskLinks } from './useTaskLinks.ts';

const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

export function RoadmapPage() {
  const { program, track, preview } = useRoadmap();
  const { done } = useTaskProgress(program, !preview);
  const links = useTaskLinks(program, !preview);
  if (!track) return null;
  const doneSet = new Set(done.keys());

  return (
    <div className="space-y-3">
      {program === 'french' && <FrenchBooks />}
      {roadmaps[program].map((w) => {
        const c = weekCompletion(w, track, doneSet);
        return (
          <details
            key={w.week}
            className="group rounded-[var(--radius-card)] bg-surface shadow-soft ring-1 ring-line"
          >
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-ink group-open:bg-brand group-open:text-on-solid">
                {w.week}
              </span>
              <span className="font-semibold">Tuần {w.week}</span>
              <span className="text-sm text-ink-soft">{w.phase.replace(/^Giai đoạn \d: /, '')}</span>
              {w.days.some((d) => d.mock_test) && <Badge color="yellow">Thi thử</Badge>}
              <span className="ml-auto w-32">
                <ProgressBar value={percent(c.done, c.total)} />
              </span>
              <span className="text-xs text-ink-muted">
                {c.done}/{c.total}
              </span>
            </summary>
            <div className="space-y-4 border-t border-line p-4">
              <WeekFocus focus={w.focus} />
              {w.days.map((d) => {
                const tasks = tasksFor(w, d.day, track);
                return (
                  <Card key={d.day} variant="soft" className="!p-3">
                    <p className="mb-2 text-sm font-semibold text-ink">
                      {DAY_NAMES[d.day - 1]} · {minutesOf(tasks)} phút
                    </p>
                    <TaskList tasks={tasks} done={done} links={links} />
                  </Card>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}

function FrenchBooks() {
  return (
    <Card>
      <h2 className="font-semibold text-ink">Sách dùng trong lộ trình</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Cần hai cuốn đầu. Các cuốn còn lại chỉ mua khi thấy thiếu. Đây là sách có bản quyền, web không kèm
        file sách.
      </p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {frenchBooks.map((b) => (
          <li key={b.title} className="rounded-2xl bg-subtle p-3 text-sm">
            <p className="font-medium text-ink">{b.title}</p>
            <p className="text-xs text-ink-muted">
              {b.publisher} · {b.role}
            </p>
            <p className="mt-1 text-ink-soft">{b.use}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
