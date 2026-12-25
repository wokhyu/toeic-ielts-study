import { describe, expect, it } from 'vitest';
import { placementTests, roadmaps, scoring, vocab } from '../content/index.ts';
import { addDays, daysBetween, nextMonday, todayVN, weekdayIndex } from './dates.ts';
import {
  adjustForProductive,
  countCorrect,
  isValidRealScore,
  trackFromCorrect,
  trackFromRealScore,
} from './placement.ts';
import {
  allTasks,
  canPractise,
  findTask,
  minutesOf,
  mockTaskFor,
  positionOn,
  taskWeek,
  unitLabel,
  unitOf,
  tasksFor,
  weekCompletion,
} from './roadmap.ts';
import { ieltsOverall, targetScore, toTen } from './scores.ts';
import { newCard, review } from './srs.ts';
import { currentStreak, percent } from './streak.ts';
import { weekRanges } from './week-ranges.ts';

describe('dates', () => {
  it('uses Vietnam time for today', () => {
    expect(todayVN(new Date('2026-11-10T18:30:00Z'))).toBe('2026-11-11');
  });

  it('finds weekdays and the next Monday', () => {
    expect(weekdayIndex('2026-11-16')).toBe(0); // Monday
    expect(weekdayIndex('2026-11-15')).toBe(6); // Sunday
    expect(nextMonday('2026-11-11')).toBe('2026-11-16');
    expect(nextMonday('2026-11-16')).toBe('2026-11-16');
    expect(daysBetween('2026-11-16', '2026-11-23')).toBe(7);
  });
});

describe('placement', () => {
  it('scores a test and maps the score to a track', () => {
    const qs = placementTests.toeic;
    const allRight = Object.fromEntries(qs.map((q) => [q.id, q.answer]));
    expect(countCorrect(qs, allRight)).toBe(50);
    expect(countCorrect(qs, {})).toBe(0);
    expect(trackFromCorrect(scoring, 'toeic', 0)).toBe('A');
    expect(trackFromCorrect(scoring, 'toeic', 30)).toBe('B');
    expect(trackFromCorrect(scoring, 'toeic', 50)).toBe('C');
    expect(trackFromCorrect(scoring, 'ielts', 17)).toBe('C');
  });

  it('maps real exam scores to a track', () => {
    expect(trackFromRealScore(scoring, 'toeic', 395)).toBe('A');
    expect(trackFromRealScore(scoring, 'toeic', 600)).toBe('B');
    expect(trackFromRealScore(scoring, 'toeic', 605)).toBe('C');
    expect(trackFromRealScore(scoring, 'ielts', 5.5)).toBe('B');
    expect(trackFromRealScore(scoring, 'ielts', 4.25)).toBe('A');
    expect(isValidRealScore('toeic', 452)).toBe(false);
    expect(isValidRealScore('ielts', 6.5)).toBe(true);
  });

  it('drops an IELTS learner one track only when both writing and speaking are lower', () => {
    expect(adjustForProductive('C', 'B', 'A')).toBe('B');
    expect(adjustForProductive('C', 'C', 'A')).toBe('C');
    expect(adjustForProductive('A', 'A', 'A')).toBe('A');
  });
});

describe('roadmap', () => {
  it('locates the study day from the start Monday', () => {
    expect(positionOn('2026-11-16', '2026-11-15', 12).status).toBe('not_started');
    expect(positionOn('2026-11-16', '2026-11-16', 12)).toEqual({ week: 1, day: 1, status: 'in_progress' });
    expect(positionOn('2026-11-16', '2026-11-29', 12)).toEqual({ week: 2, day: 7, status: 'in_progress' });
    expect(positionOn('2026-11-16', addDays('2026-11-16', 84), 12).status).toBe('finished');
  });

  it('gives each track its own tasks within the daily budget', () => {
    const week = roadmaps.toeic[0];
    const a = tasksFor(week, 1, 'A');
    expect(a.some((t) => t.track === 'B')).toBe(false);
    expect(minutesOf(a)).toBeGreaterThanOrEqual(120);
    expect(tasksFor(week, 7, 'A')).toEqual([]);
    const done = new Set([a[0].id]);
    expect(weekCompletion(week, 'A', done).done).toBe(1);
    expect(allTasks(roadmaps.ielts, 'C').length).toBeGreaterThan(200);
  });

  it('links practice tasks to the question bank ("Làm ngay")', () => {
    expect(taskWeek('toeic-w12d6t1')).toBe(12);
    const found = findTask(roadmaps.toeic, 'toeic-w2d1t3');
    expect(found).toMatchObject({ week: 2, day: 1 });
    expect(found?.task.practice).toEqual({ kind: 'practice', tags: ['tense', 'part5'], count: 20 });

    // Days built around bank practice have a linked task on every track (IELTS day 4
    // is writing and speaking; TOEIC week 1 day 2 is Part 1, which the bank does not have).
    const linkedDays = { toeic: [1, 3, 4, 5], ielts: [1, 3, 5] };
    for (const program of ['toeic', 'ielts'] as const) {
      // Rest and exam weeks have no practice.
      for (const w of roadmaps[program].filter((x) => !x.light)) {
        for (const track of ['A', 'B', 'C'] as const) {
          for (const day of linkedDays[program]) {
            // IELTS weeks 23–25 sit a Cambridge test from the book on Friday instead of a mini test.
            if (program === 'ielts' && day === 5 && w.week >= 23) continue;
            expect(tasksFor(w, day, track).some((t) => t.practice)).toBe(true);
          }
        }
      }
    }

    const mini = tasksFor(roadmaps.ielts[0], 5, 'B').find((t) => t.practice?.kind === 'exam');
    expect(mini?.practice).toMatchObject({ kind: 'exam', minutes: 35 });

    // A mock link needs a mock test for that week.
    const mock = mockTaskFor(roadmaps.toeic, 4)!;
    expect(mock.id).toBe('toeic-w4d6t1');
    expect(canPractise(mock, new Set([4]))).toBe(true);
    expect(canPractise(mockTaskFor(roadmaps.toeic, 8)!, new Set([4]))).toBe(false);
    expect(mockTaskFor(roadmaps.toeic, 3)).toBeUndefined();
    expect(canPractise(findTask(roadmaps.toeic, 'toeic-w1d1t2')!.task, new Set())).toBe(false);
  });
});

describe('26-week roadmaps', () => {
  const mondayPlus = (weeks: number) => addDays('2026-12-28', 7 * weeks);

  it('runs IELTS and French from 28/12/2026 to 27/06/2027', () => {
    for (const program of ['ielts', 'french'] as const) {
      const n = roadmaps[program].length;
      expect(n).toBe(26);
      expect(positionOn('2026-12-28', '2027-06-27', n)).toEqual({ week: 26, day: 7, status: 'in_progress' });
      expect(positionOn('2026-12-28', mondayPlus(26), n).status).toBe('finished');
    }
  });

  it('keeps each IELTS topic for two weeks, with its own words and prompts', () => {
    const { ielts, toeic } = roadmaps;
    expect([1, 2, 3, 4, 24, 26].map((w) => unitOf(ielts, w))).toEqual([1, 1, 2, 2, 12, 12]);
    expect(unitOf(toeic, 5)).toBe(5);
    expect(unitLabel(ielts, 2)).toBe('Tuần 3–4');
    expect(unitLabel(ielts, 12)).toBe('Tuần 23–26');
    expect(unitLabel(toeic, 12)).toBe('Tuần 12');
    expect(mockTaskFor(ielts, 8)?.id).toBe('ielts-w8d6t1'); // the site's own mock test
    expect(ielts.filter((w) => w.light).map((w) => w.week)).toEqual([6, 26]);
  });

  it('sits 19 Cambridge tests, as many as five books hold', () => {
    const tests = roadmaps.ielts.flatMap((w) =>
      w.days.flatMap((d) =>
        d.tasks.filter((t) => t.skill === 'mock' && /^1 đề Cambridge|^Đề Cambridge.*Reading/.test(t.title)),
      ),
    );
    expect(tests).toHaveLength(19);
  });

  it('keeps French to one track of about 45 minutes a day, with 15 new words a week', () => {
    for (const w of roadmaps.french) {
      for (const d of w.days) {
        expect(d.tasks.every((t) => t.track === 'all' && !t.practice)).toBe(true);
        if (d.day <= 5) expect(minutesOf(d.tasks)).toBe(45);
      }
      expect(vocab.french.filter((c) => c.week === w.week)).toHaveLength(w.week === 26 ? 0 : 15);
    }
    expect(targetScore('french', 'A')).toBe(50);
  });

  it('writes week lists with ranges', () => {
    expect(weekRanges([1, 8, 9, 10, 25])).toBe('1, 8–10, 25');
    expect(weekRanges([])).toBe('');
  });
});

describe('srs', () => {
  it('grows the interval on success and resets on failure', () => {
    let c = newCard('2026-11-11');
    c = review(c, 'good', '2026-11-11');
    expect(c).toMatchObject({ reps: 1, interval_days: 1, due_date: '2026-11-12' });
    c = review(c, 'good', '2026-11-12');
    expect(c).toMatchObject({ reps: 2, interval_days: 6, due_date: '2026-11-18' });
    c = review(c, 'good', '2026-11-18');
    expect(c.interval_days).toBe(15);
    const lapsed = review(c, 'again', '2026-12-03');
    expect(lapsed).toMatchObject({ reps: 0, interval_days: 1, due_date: '2026-12-04' });
    expect(lapsed.ease).toBeLessThan(c.ease);
    expect(review(newCard('2026-11-11'), 'easy', '2026-11-11').interval_days).toBe(3);
  });
});

describe('streak', () => {
  it('counts consecutive days ending today or yesterday', () => {
    expect(currentStreak([], '2026-11-11')).toBe(0);
    expect(currentStreak(['2026-11-11', '2026-11-10', '2026-11-10', '2026-11-08'], '2026-11-11')).toBe(2);
    expect(currentStreak(['2026-11-10', '2026-11-09'], '2026-11-11')).toBe(2);
    expect(currentStreak(['2026-11-08'], '2026-11-11')).toBe(0);
    expect(percent(1, 3)).toBe(33);
    expect(percent(1, 0)).toBe(0);
  });
});

describe('scores', () => {
  it('rounds the IELTS overall band like the official rule', () => {
    expect(ieltsOverall([6.5, 6.5, 5, 7])).toBe(6.5); // 6.25 -> 6.5
    expect(ieltsOverall([6, 6, 6, 6.5])).toBe(6); // 6.125 -> 6
    expect(ieltsOverall([7, 7, 6.5, 7])).toBe(7); // 6.875 -> 7
  });

  it('converts on-tap-11 scores to a mark out of ten', () => {
    expect(toTen(850, 1000)).toBe(8.5);
    expect(toTen(0, 0)).toBe(0);
  });
});
