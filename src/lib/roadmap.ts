import type { Program, Task, Track, Week } from '../content/schema.ts';
import { addDays, daysBetween } from './dates.ts';
import { bankBase } from './types.ts';
import { weekRanges } from './week-ranges.ts';

export interface StudyPosition {
  week: number; // 1..number of weeks in the roadmap
  day: number; // 1..7, 7 = Sunday (rest)
  status: 'not_started' | 'in_progress' | 'finished';
}

/** Where the learner is in a roadmap of `totalWeeks` weeks, given the Monday they started. */
export function positionOn(startDate: string, today: string, totalWeeks: number): StudyPosition {
  const diff = daysBetween(startDate, today);
  if (diff < 0) return { week: 1, day: 1, status: 'not_started' };
  if (diff >= totalWeeks * 7) return { week: totalWeeks, day: 7, status: 'finished' };
  return { week: Math.floor(diff / 7) + 1, day: (diff % 7) + 1, status: 'in_progress' };
}

/** The content week (vocabulary, Writing prompts, Speaking set) of a roadmap week. */
export function unitOf(weeks: Week[], week: number): number {
  return weeks.find((w) => w.week === week)?.unit ?? week;
}

/** "Tuần 5" or "Tuần 3–4": the roadmap weeks that use one content week. */
export function unitLabel(weeks: Week[], unit: number): string {
  const used = weeks.filter((w) => (w.unit ?? w.week) === unit).map((w) => w.week);
  return `Tuần ${weekRanges(used.length > 0 ? used : [unit])}`;
}

export function tasksFor(week: Week, day: number, track: Track): Task[] {
  const d = week.days.find((x) => x.day === day);
  return d ? d.tasks.filter((t) => t.track === 'all' || t.track === track) : [];
}

export function minutesOf(tasks: Task[]): number {
  return tasks.reduce((s, t) => s + t.minutes, 0);
}

export function allTasks(weeks: Week[], track: Track): Task[] {
  return weeks.flatMap((w) =>
    w.days.flatMap((d) => d.tasks.filter((t) => t.track === 'all' || t.track === track)),
  );
}

export function weekCompletion(week: Week, track: Track, done: Set<string>): { done: number; total: number } {
  const tasks = week.days.flatMap((d) => tasksFor(week, d.day, track));
  return { done: tasks.filter((t) => done.has(t.id)).length, total: tasks.length };
}

/** What a learner has in front of them on a day: where they are, this week's tasks and the day's. */
export function planOn(
  weeks: Week[],
  track: Track,
  startDate: string,
  today: string,
): StudyPosition & { weekTasks: Task[]; todayTasks: Task[] } {
  const position = positionOn(startDate, today, weeks.length);
  const week = weeks[position.week - 1];
  return {
    ...position,
    weekTasks: week.days.flatMap((d) => tasksFor(week, d.day, track)),
    todayTasks: position.status === 'in_progress' ? tasksFor(week, position.day, track) : [],
  };
}

export interface DaySummary {
  day: number; // 1..7, 7 = Sunday (rest)
  /** Null while the learner has not picked a start date. */
  date: string | null;
  done: number;
  total: number;
}

/** The seven days of a roadmap week: their dates and how much of each is done. */
export function weekDays(
  week: Week,
  track: Track,
  done: ReadonlySet<string>,
  startDate: string | null,
): DaySummary[] {
  return Array.from({ length: 7 }, (_, i) => {
    const tasks = tasksFor(week, i + 1, track);
    return {
      day: i + 1,
      date: startDate ? addDays(startDate, (week.week - 1) * 7 + i) : null,
      done: tasks.filter((t) => done.has(t.id)).length,
      total: tasks.length,
    };
  });
}

/** Consecutive weeks of the same phase, e.g. "Giai đoạn 2: Chiến thuật theo dạng bài". */
export function groupByPhase(weeks: Week[]): { phase: string; weeks: Week[] }[] {
  const groups: { phase: string; weeks: Week[] }[] = [];
  for (const w of weeks) {
    const last = groups[groups.length - 1];
    if (last?.phase === w.phase) last.weeks.push(w);
    else groups.push({ phase: w.phase, weeks: [w] });
  }
  return groups;
}

/** "Chiến thuật theo dạng bài" from "Giai đoạn 2: Chiến thuật theo dạng bài". */
export function phaseName(phase: string): string {
  return phase.replace(/^Giai đoạn \d+: /, '');
}

/** Week number from a task id such as "toeic-w4d6t1". */
export function taskWeek(id: string): number {
  const m = /-w(\d+)d\d+t\d+$/.exec(id);
  return m ? Number(m[1]) : 0;
}

export function findTask(weeks: Week[], id: string): { task: Task; week: number; day: number } | undefined {
  for (const w of weeks) {
    for (const d of w.days) {
      const task = d.tasks.find((t) => t.id === id);
      if (task) return { task, week: w.week, day: d.day };
    }
  }
  return undefined;
}

/** The mock test task of a week, ticked by submitting that week's mock test. */
export function mockTaskFor(weeks: Week[], week: number): Task | undefined {
  return weeks
    .find((w) => w.week === week)
    ?.days.flatMap((d) => d.tasks)
    .find((t) => t.practice?.kind === 'mock');
}

/** Where a task's "Làm ngay" button goes. */
export function taskHref(program: Program, task: Task): string {
  const kind = task.practice?.kind;
  if (kind === 'writing' || kind === 'speaking' || kind === 'review')
    return `/c/${program}/viet-noi/nv/${task.id}`;
  return `${bankBase(program)}/nv/${task.id}`;
}

/** Vocabulary tasks done on the Flashcard page, e.g. "Ôn từ vựng tuần này trên Flashcard". */
export function onFlashcards(task: Task): boolean {
  return task.skill === 'vocab' && /flashcard/i.test(task.title);
}

/** Whether "Làm ngay" can open something: a mock link needs a mock test for that week. */
export function canPractise(task: Task, mockWeeks: ReadonlySet<number>): boolean {
  if (!task.practice) return false;
  return task.practice.kind !== 'mock' || mockWeeks.has(taskWeek(task.id));
}
