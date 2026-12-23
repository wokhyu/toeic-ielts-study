// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from './harness.ts';

// The keep-alive workflow runs scripts/heartbeat.sql against production, so the
// tests run that same file rather than a copy of the statement.
const root = join(import.meta.dirname, '..', '..');
const HEARTBEAT_SQL = readFileSync(join(root, 'scripts', 'heartbeat.sql'), 'utf8');

let t: TestDb;

beforeAll(async () => {
  t = await createTestDb();
});

const beat = async () => {
  const { rows } = await t.db.query<{ beats: number | bigint }>(HEARTBEAT_SQL);
  expect(rows).toHaveLength(1);
  return Number(rows[0]?.beats);
};

describe('keep-alive heartbeat', () => {
  it('starts with one row and counts every beat', async () => {
    const before = await t.db.query<{ beats: number | bigint }>('select beats from heartbeat');
    expect(before.rows.map((r) => Number(r.beats))).toEqual([0]);
    expect(await beat()).toBe(1);
    expect(await beat()).toBe(2);
    const after = await t.db.query<{ n: number; fresh: boolean }>(
      `select count(*)::int as n, bool_and(beat_at >= now() - interval '1 minute') as fresh from heartbeat`,
    );
    expect(after.rows[0]).toEqual({ n: 1, fresh: true });
  });

  it('recreates the row if it was deleted', async () => {
    await t.db.query('delete from heartbeat');
    expect(await beat()).toBe(1);
  });

  it('holds a single row', async () => {
    await expect(t.db.query('insert into heartbeat (id) values (2)')).rejects.toThrow(/check constraint/);
  });

  it('is not reachable through the API', async () => {
    const admin = await t.signUp('heartbeat-admin@example.com');
    await t.makeAdmin(admin);
    const learner = await t.signUp('heartbeat-learner@example.com');
    for (const user of [admin, learner]) {
      await expect(t.q(user, 'select * from heartbeat')).rejects.toThrow(/permission denied/);
      await expect(t.q(user, HEARTBEAT_SQL)).rejects.toThrow(/permission denied/);
    }
    await t.db.exec('set role anon');
    try {
      await expect(t.db.query('select * from heartbeat')).rejects.toThrow(/permission denied/);
    } finally {
      await t.db.exec('reset role');
    }
  });

  it('is the file the keep-alive workflow runs', () => {
    const workflow = readFileSync(join(root, '.github', 'workflows', 'keep-alive.yml'), 'utf8');
    expect(workflow).toContain('-f scripts/heartbeat.sql');
  });
});
