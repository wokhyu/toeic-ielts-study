// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Week } from '../../src/content/schema.ts';
import { createTestDb, type TestDb } from './harness.ts';

// What the move from 12 to 26 IELTS weeks does to work learners already did.
let t: TestDb;
let learner: string;
let friend: string;
let fresh: string; // approved, starts next week

// Learners may not call vn_today() themselves.
const VN_TODAY = `(now() at time zone 'Asia/Ho_Chi_Minh')::date`;

const contentTasks = (program: string) => {
  const dir = join(import.meta.dirname, '..', '..', 'content', 'roadmap', program);
  return readdirSync(dir).flatMap((f) => {
    const w = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Week;
    return w.days.flatMap((d) => d.tasks.map((x) => ({ ...x, week: w.week, day: d.day })));
  });
};
const oldTask = (week: number, day: number, n: number, practice: unknown = null) => ({
  id: `ielts-w${week}d${day}t${n}`,
  week,
  day,
  skill: 'writing',
  track: 'all',
  minutes: 30,
  title: 'old',
  group_activity: false,
  practice,
});
const rows = async <T>(sql: string, params: unknown[] = []) => (await t.db.query<T>(sql, params)).rows;
const ticks = async (user: string) =>
  (
    await rows<{ task_id: string }>('select task_id from task_progress where user_id = $1 order by task_id', [
      user,
    ])
  ).map((r) => r.task_id);

beforeAll(async () => {
  t = await createTestDb({ before: '20261225000001_ielts_26_weeks_french.sql' });
  const admin = await t.signUp('admin26@example.com');
  learner = await t.signUp('learner26@example.com');
  friend = await t.signUp('friend26@example.com');
  fresh = await t.signUp('fresh26@example.com');
  await t.makeAdmin(admin);
  const enroll = (user: string, course: string, startedDaysAgo: number) =>
    t.q(admin, `select admin_set_enrollment($1, $2, 'approved', 'B', ${VN_TODAY} - $3::int)`, [
      user,
      course,
      startedDaysAgo,
    ]);
  await enroll(learner, 'ielts', 30); // week 5, third day
  await enroll(learner, 'toeic', 30);
  await enroll(friend, 'ielts', 100); // finished
  await enroll(fresh, 'ielts', -4);

  await t.db.query('select content_upsert_roadmap_tasks($1, $2)', [
    'ielts',
    JSON.stringify([
      oldTask(1, 1, 1),
      oldTask(2, 1, 1),
      oldTask(2, 2, 3, { kind: 'writing' }),
      oldTask(3, 1, 1),
      oldTask(4, 1, 1),
      oldTask(4, 6, 1, { kind: 'mock' }),
      oldTask(12, 5, 2),
      oldTask(12, 6, 2),
    ]),
  ]);
  for (const id of ['w1d1t1', 'w2d1t1', 'w3d1t1', 'w4d1t1', 'w4d6t1', 'w12d5t2', 'w12d6t2']) {
    await t.q(learner, `insert into task_progress (course_id, task_id) values ('ielts', $1)`, [
      `ielts-${id}`,
    ]);
  }
  await t.q(learner, `insert into task_progress (course_id, task_id) values ('toeic', 'toeic-w4d1t1')`);
  await t.q(
    learner,
    `insert into submissions (course_id, kind, prompt_id, task_id, text, shared)
     values ('ielts', 'writing', 'w02-a', 'ielts-w2d2t3', 'Some people think that work matters.', true)`,
  );
  await t.db.query(
    `insert into ot_attempts (user_id, course_id, mode, config, task_id)
     values ($1, 'ielts', 'exam', '{"task_id": "ielts-w3d1t1", "minutes": 30}', 'ielts-w3d1t1')`,
    [learner],
  );
  await t.q(
    learner,
    `insert into mock_scores (course_id, week, listening, reading, writing, speaking, total)
     values ('ielts', 4, 5, 5, 5, 5, 5), ('toeic', 4, 300, 300, null, null, 600)`,
  );
  await t.db.query(
    `insert into ot_mock_tests (id, course_id, title, minutes, week, sections)
     values ('ielts-mock-1', 'ielts', 'Mock', 90, 4, '[]')`,
  );
  await t.migrateRest();
});

describe('moving IELTS to 26 weeks', () => {
  it('moves ticks to the matching week and leaves TOEIC alone', async () => {
    expect(await ticks(learner)).toEqual(
      [
        'ielts-w1d1t1',
        'ielts-w3d1t1',
        'ielts-w3d2t3', // ticked by the submission below
        'ielts-w5d1t1',
        'ielts-w7d1t1',
        'ielts-w8d6t1', // the mock Saturday closes the second week
        'ielts-w23d5t2',
        'ielts-w24d6t2',
        'toeic-w4d1t1',
      ].sort(),
    );
  });

  it('moves the task of submissions and attempts', async () => {
    expect(await rows('select task_id, word_count > 0 as counted from submissions')).toEqual([
      { task_id: 'ielts-w3d2t3', counted: true },
    ]);
    expect(await rows(`select task_id, config from ot_attempts`)).toEqual([
      { task_id: 'ielts-w5d1t1', config: { task_id: 'ielts-w5d1t1', minutes: 30 } },
    ]);
  });

  it('moves mock tests and their scores', async () => {
    expect(await rows('select course_id, week from mock_scores order by course_id')).toEqual([
      { course_id: 'ielts', week: 8 },
      { course_id: 'toeic', week: 4 },
    ]);
    expect(await rows('select week from ot_mock_tests')).toEqual([{ week: 8 }]);
  });

  it('keeps every learner at the topic and weekday they had reached', async () => {
    const started = async (user: string, course: string) =>
      (
        await rows<{ days: number }>(
          'select vn_today() - start_date as days from enrollments where user_id = $1 and course_id = $2',
          [user, course],
        )
      )[0].days;
    expect(await started(learner, 'ielts')).toBe(30 + 4 * 7); // week 5 is now week 9
    expect(await started(learner, 'toeic')).toBe(30);
    expect(await started(friend, 'ielts')).toBe(100 + 12 * 7); // past week 26 of 26
    expect(await started(fresh, 'ielts')).toBe(-4);
  });

  it('loads the new roadmaps, and old leftovers do not count', async () => {
    for (const program of ['ielts', 'french']) {
      const tasks = contentTasks(program);
      await t.db.query('select content_upsert_roadmap_tasks($1, $2)', [program, JSON.stringify(tasks)]);
      expect(
        await rows(
          'select count(*)::int as n, max(week) as last from roadmap_tasks where course_id = $1 and week is not null',
          [program],
        ),
      ).toEqual([{ n: tasks.length, last: 26 }]);
    }
    // Every tick that was moved points to a task of the new roadmap.
    expect(
      await rows(
        `select tp.task_id from task_progress tp join roadmap_tasks rt on rt.id = tp.task_id
          where tp.course_id = 'ielts' and rt.week is null`,
      ),
    ).toEqual([]);
  });
});

describe('French course', () => {
  it('can be joined, started and scored out of 100', async () => {
    expect(await t.q(fresh, `select request_enrollment('french') as status`)).toEqual([
      { status: 'pending' },
    ]);
    await t.db.query(`update enrollments set status = 'approved' where course_id = 'french'`);
    await t.q(
      fresh,
      `update enrollments set start_date = ${VN_TODAY}, track = 'A' where course_id = 'french'`,
    );
    await t.q(fresh, `insert into task_progress (course_id, task_id) values ('french', 'french-w1d1t1')`);
    const score = (listening: number, total: number) =>
      t.q(
        fresh,
        `insert into mock_scores (course_id, week, listening, reading, writing, speaking, total)
         values ('french', 26, $1, 15, 15, 15, $2)`,
        [listening, total],
      );
    await score(20, 65);
    await expect(score(26, 71)).rejects.toThrow(/mock_scores_range/);
    const [{ p }] = await t.q<{ p: { totals: { tasks: number } } }>(
      fresh,
      `select learner_progress('french', null) as p`,
    );
    expect(p.totals.tasks).toBe(1);
  });
});
