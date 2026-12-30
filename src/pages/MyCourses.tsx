import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CourseArt } from '../components/art/CourseArt.tsx';
import { Mascot } from '../components/art/Mascot.tsx';
import { IconCheck, IconChevronRight } from '../components/icons.tsx';
import { Card, ProgressBar, Skeleton } from '../components/ui.tsx';
import { isProgram, roadmaps } from '../content/index.ts';
import { useAuth } from '../lib/auth-context.ts';
import { formatDayMonth, todayVN } from '../lib/dates.ts';
import { planOn } from '../lib/roadmap.ts';
import { percent } from '../lib/streak.ts';
import { db } from '../lib/supabase.ts';
import { wrapTitle } from '../lib/text.ts';
import { enterPath, type Course, type Enrollment } from '../lib/types.ts';
import { unwrap, useAsync } from '../lib/useAsync.ts';

/** The roadmap position behind an enrolment; null until the learner has a track and a start date. */
function planFor(e: Enrollment, today: string) {
  if (!isProgram(e.course_id) || !e.track || !e.start_date) return null;
  return planOn(roadmaps[e.course_id], e.track, e.start_date, today);
}

type Plan = NonNullable<ReturnType<typeof planFor>>;

/** The greeting and the learner's own courses, each with what is left to do today. */
export function MyCourses({ courses }: { courses: Course[] }) {
  const { session, profile, enrollments } = useAuth();
  const today = todayVN();
  const userId = session?.user.id;
  const plans = useMemo(
    () => new Map(enrollments.map((e) => [e.course_id, planFor(e, today)])),
    [enrollments, today],
  );

  const load = useCallback(async () => {
    const ids = [...plans.values()].flatMap((p) => p?.weekTasks.map((t) => t.id) ?? []);
    if (!userId || ids.length === 0) return new Set<string>();
    const rows = unwrap(
      await db().from('task_progress').select('task_id').eq('user_id', userId).in('task_id', ids),
    ) as { task_id: string }[];
    return new Set(rows.map((r) => r.task_id));
  }, [plans, userId]);
  const { data: done, error } = useAsync(load);

  const left = courses.reduce(
    (sum, c) => sum + (plans.get(c.id)?.todayTasks.filter((t) => !done?.has(t.id)).length ?? 0),
    0,
  );
  const planned = courses.some((c) => (plans.get(c.id)?.todayTasks.length ?? 0) > 0);
  const name = profile?.display_name?.trim().split(/\s+/).pop();

  return (
    <section>
      <div className="mb-5 flex items-center gap-4">
        <Mascot mood={done && planned && left === 0 ? 'cheer' : 'happy'} size={72} decorative />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Chào {name ?? 'bạn'}!</h1>
          <p className="mt-0.5 text-ink-soft">
            {!planned
              ? 'Chọn khóa để học tiếp.'
              : !done
                ? error
                  ? 'Chọn khóa để học tiếp.'
                  : 'Đang xem hôm nay còn việc gì…'
                : left > 0
                  ? `Hôm nay còn ${left} việc.`
                  : 'Hôm nay xong hết việc rồi, giỏi lắm!'}
          </p>
        </div>
      </div>
      <ul className="grid gap-4 md:grid-cols-2">
        {courses.map((c) => (
          <li key={c.id}>
            <Link
              to={enterPath(c.id)}
              className="group block h-full rounded-[var(--radius-card)] transition hover:-translate-y-0.5"
            >
              <Card className="flex h-full items-stretch gap-4 !p-3 transition group-hover:shadow-lift sm:!p-4">
                <CourseArt course={c.id} className="h-auto w-20 shrink-0 rounded-2xl sm:w-28" />
                <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 py-1">
                  <h2 className="font-semibold text-balance text-ink">{wrapTitle(c.title)}</h2>
                  <Status course={c} plan={plans.get(c.id) ?? null} done={done} failed={error !== null} />
                </div>
                <IconChevronRight className="shrink-0 self-center text-ink-faint transition group-hover:text-brand-ink" />
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Status({
  course,
  plan,
  done,
  failed,
}: {
  course: Course;
  plan: Plan | null;
  done: ReadonlySet<string> | undefined;
  failed: boolean;
}) {
  const { enrollmentFor } = useAuth();
  const enrollment = enrollmentFor(course.id);
  if (!isProgram(course.id)) {
    return <p className="text-sm text-ink-soft">Luyện theo chủ đề, thi thử, ôn lại câu sai</p>;
  }
  if (!plan) {
    return (
      <p className="text-sm text-ink-soft">
        {enrollment?.track || course.id === 'french'
          ? 'Chọn ngày bắt đầu để có lịch học'
          : 'Làm bài test đầu vào để được xếp nhánh'}
      </p>
    );
  }
  const weeks = roadmaps[course.id].length;
  if (plan.status === 'not_started') {
    return (
      <p className="text-sm text-ink-soft">
        Bắt đầu ngày {formatDayMonth(enrollment?.start_date ?? '')}, lộ trình {weeks} tuần
      </p>
    );
  }
  if (plan.status === 'finished') {
    return <p className="text-sm text-ink-soft">Đã đi hết lộ trình {weeks} tuần</p>;
  }

  const count = (tasks: { id: string }[]) => tasks.filter((t) => done?.has(t.id)).length;
  const left = plan.todayTasks.length - count(plan.todayTasks);
  return (
    <>
      <p className="text-sm text-ink-soft">
        Tuần {plan.week}/{weeks}
        {done && `, xong ${count(plan.weekTasks)}/${plan.weekTasks.length} việc`}
      </p>
      <ProgressBar
        value={percent(count(plan.weekTasks), plan.weekTasks.length)}
        label={`Việc đã xong trong tuần ${plan.week}`}
      />
      {done ? (
        <p className="flex items-center gap-1 text-sm font-medium">
          {plan.todayTasks.length === 0 ? (
            <span className="text-ink-soft">Hôm nay nghỉ</span>
          ) : left > 0 ? (
            <span className="text-brand-ink">Hôm nay còn {left} việc</span>
          ) : (
            <span className="inline-flex items-center gap-1 text-ok-ink">
              <IconCheck size={15} strokeWidth={3} /> Hôm nay xong rồi
            </span>
          )}
        </p>
      ) : (
        !failed && <Skeleton className="h-5 w-32" />
      )}
    </>
  );
}
