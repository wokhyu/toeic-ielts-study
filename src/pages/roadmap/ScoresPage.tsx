import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ScoreTrend } from '../../components/charts/ScoreTrend.tsx';
import { Dialog } from '../../components/Dialog.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconExternal, IconPlus, IconTrash } from '../../components/icons.tsx';
import { buttonClass, iconButtonClass } from '../../components/styles.ts';
import { Button, Card, EmptyState, ErrorBox, Field, inputClass, PageSkeleton } from '../../components/ui.tsx';
import { roadmaps } from '../../content/index.ts';
import type { Program } from '../../content/schema.ts';
import { formatDateVN, todayVN } from '../../lib/dates.ts';
import { positionOn } from '../../lib/roadmap.ts';
import { ieltsOverall, targetScore } from '../../lib/scores.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import type { MockScore } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { weekRanges } from '../../lib/week-ranges.ts';
import { useRoadmap } from './context.ts';

/** What one part of the test may score, and how the total is built. */
const RULES: Record<Program, { valid(n: number): boolean; hint: string; total(parts: number[]): number }> = {
  toeic: {
    valid: (n) => n >= 5 && n <= 495,
    hint: 'Mỗi phần TOEIC từ 5 đến 495.',
    total: (parts) => parts.reduce((a, b) => a + b, 0),
  },
  ielts: {
    valid: (n) => n >= 0 && n <= 9 && (n * 2) % 1 === 0,
    hint: 'Mỗi band IELTS từ 0 đến 9, bước 0.5.',
    total: ieltsOverall,
  },
  french: {
    valid: (n) => n >= 0 && n <= 25 && (n * 2) % 1 === 0,
    hint: 'Mỗi phần DELF từ 0 đến 25, bước 0.5. Phần chưa thi thì nhập 0.',
    total: (parts) => parts.reduce((a, b) => a + b, 0),
  },
};

const SOURCES: Record<Program, { label: string; url: string }> = {
  toeic: {
    label: 'Đề mẫu chính thức của ETS',
    url: 'https://www.ets.org/toeic/test-takers/sample-questions.html',
  },
  ielts: {
    label: 'Đề luyện miễn phí của British Council',
    url: 'https://takeielts.britishcouncil.org/prepare/ielts-free-practice-mock-tests/academic',
  },
  french: {
    label: 'Đề mẫu DELF A1 của France Éducation international',
    url: 'https://www.france-education-international.fr/diplome/delf-tout-public/niveau-a1/exemples-sujets',
  },
};

type Part = 'listening' | 'reading' | 'writing' | 'speaking';
const PARTS: Record<Program, Part[]> = {
  toeic: ['listening', 'reading'],
  ielts: ['listening', 'reading', 'writing', 'speaking'],
  french: ['listening', 'reading', 'writing', 'speaking'],
};
const PART_LABEL: Record<Part, string> = {
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
  speaking: 'Speaking',
};

export function ScoresPage() {
  const { program, preview, track } = useRoadmap();
  const { toast } = useFeedback();
  const [adding, setAdding] = useState(false);
  const load = useCallback(async () => {
    if (preview) return [] as MockScore[];
    return unwrap(
      await db().from('mock_scores').select('*').eq('course_id', program).order('taken_at').order('id'),
    ) as MockScore[];
  }, [program, preview]);
  const { data, loading, error, reload } = useAsync(load);
  const parts = PARTS[program];
  const testWeeks = roadmaps[program].filter((w) => w.days.some((d) => d.mock_test)).map((w) => w.week);

  if (loading && !data) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const rows = data ?? [];
  const newestFirst = [...rows].reverse();

  const remove = async (row: MockScore) => {
    const { error: err } = await db().from('mock_scores').delete().eq('id', row.id);
    if (err) {
      toast(`Chưa xóa được. ${errorMessage(err)}`, { tone: 'error' });
      return;
    }
    reload();
    toast(`Đã xóa điểm ngày ${formatDateVN(row.taken_at)}`, {
      action: { label: 'Hoàn tác', onClick: () => void restore(row) },
    });
  };
  const restore = async (row: MockScore) => {
    const { error: err } = await db()
      .from('mock_scores')
      .insert({
        course_id: row.course_id,
        week: row.week,
        taken_at: row.taken_at,
        total: row.total,
        ...Object.fromEntries(parts.map((p) => [p, row[p]])),
      });
    if (err) toast(`Chưa khôi phục được. ${errorMessage(err)}`, { tone: 'error' });
    reload();
  };

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <EmptyState
          title="Chưa có điểm thi thử nào"
          mood="thinking"
          action={
            !preview && (
              <div className="flex flex-wrap justify-center gap-2">
                {program !== 'french' && (
                  <Link to={`/c/${program}/luyen/thi-thu`} className={buttonClass('primary')}>
                    Thi thử trên web
                  </Link>
                )}
                <Button
                  variant={program === 'french' ? 'primary' : 'secondary'}
                  onClick={() => setAdding(true)}
                >
                  Nhập điểm đề ngoài
                </Button>
              </div>
            )
          }
        >
          {program === 'french'
            ? 'Làm một đề mẫu DELF rồi nhập điểm, biểu đồ tiến bộ sẽ hiện ở đây.'
            : 'Thi thử trên web thì điểm tự lưu. Làm đề ở ngoài thì nhập điểm vào đây để vẽ biểu đồ tiến bộ.'}
        </EmptyState>
      ) : (
        <>
          <Card>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold text-ink">Điểm qua từng lần thi</h2>
              <Button size="sm" onClick={() => setAdding(true)}>
                <IconPlus size={16} /> Nhập điểm
              </Button>
            </div>
            <ScoreTrend program={program} rows={rows} target={targetScore(program, track)} />
          </Card>
          <Card className="overflow-hidden !p-0">
            <table className="hidden w-full text-left text-sm sm:table">
              <thead className="border-b border-line text-ink-muted">
                <tr>
                  <th className="py-3 pr-2 pl-5 font-medium">Ngày</th>
                  <th className="px-2 font-medium">Tuần</th>
                  {parts.map((p) => (
                    <th key={p} className="px-2 text-right font-medium">
                      {PART_LABEL[p]}
                    </th>
                  ))}
                  <th className="px-2 text-right font-medium">Tổng</th>
                  <th className="w-44">
                    <span className="sr-only">Nguồn điểm</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {newestFirst.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-2 pl-5">{formatDateVN(r.taken_at)}</td>
                    <td className="px-2">{r.week ?? '–'}</td>
                    {parts.map((p) => (
                      <td key={p} className="px-2 text-right">
                        {r[p] ?? '–'}
                      </td>
                    ))}
                    <td className="px-2 text-right text-base font-semibold text-ink">{r.total}</td>
                    <td className="h-13 pr-3 text-right">
                      <Source row={r} onRemove={() => void remove(r)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line sm:hidden">
              {newestFirst.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2.5 pr-2 pl-4">
                  <span className="w-14 shrink-0 text-xl font-semibold text-ink tabular-nums">{r.total}</span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block text-ink">
                      {formatDateVN(r.taken_at)}
                      {r.week !== null && `, tuần ${r.week}`}
                    </span>
                    <span className="flex flex-wrap gap-x-3 text-xs text-ink-muted tabular-nums">
                      {parts.map((p) => (
                        <span key={p}>
                          {PART_LABEL[p]} {r[p] ?? '–'}
                        </span>
                      ))}
                    </span>
                  </span>
                  <Source row={r} onRemove={() => void remove(r)} />
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <p className="px-1 text-sm text-ink-soft">
        Lịch thi thử: Thứ 7 các tuần {weekRanges(testWeeks)}. Cần đề làm thêm thì có{' '}
        <a
          className="font-medium text-brand-ink underline underline-offset-2"
          href={SOURCES[program].url}
          target="_blank"
          rel="noreferrer"
        >
          {SOURCES[program].label} <IconExternal size={13} className="inline align-[-1px]" />
          <span className="sr-only"> (mở tab mới)</span>
        </a>
        .
      </p>

      <Dialog open={adding} onClose={() => setAdding(false)} title="Nhập điểm thi thử">
        <ScoreForm
          testWeeks={testWeeks}
          onSaved={() => {
            setAdding(false);
            reload();
          }}
        />
      </Dialog>
    </div>
  );
}

function Source({ row, onRemove }: { row: MockScore; onRemove(): void }) {
  if (row.source === 'mock_test') {
    return (
      <Link
        to={`/c/${row.course_id}/luyen/ket-qua/${row.attempt_id}`}
        className={buttonClass('ghost', 'sm', '!text-brand-ink')}
      >
        Xem bài
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Xóa điểm ngày ${formatDateVN(row.taken_at)}`}
      title="Xóa"
      className={`inline-grid ${iconButtonClass}`}
    >
      <IconTrash size={18} />
    </button>
  );
}

function ScoreForm({ testWeeks, onSaved }: { testWeeks: number[]; onSaved(): void }) {
  const { program, startDate } = useRoadmap();
  const { toast } = useFeedback();
  const parts = PARTS[program];
  const rules = RULES[program];
  // Most often it is the latest scheduled test that gets entered.
  const [form, setForm] = useState<Record<string, string>>(() => {
    const today = todayVN();
    const current = startDate ? positionOn(startDate, today, roadmaps[program].length).week : 0;
    return { week: String(testWeeks.filter((w) => w <= current).at(-1) ?? ''), taken_at: today };
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const nums = parts.map((p) => {
    const raw = (form[p] ?? '').trim().replace(',', '.');
    return raw === '' ? Number.NaN : Number(raw);
  });
  const total = nums.every((n) => Number.isFinite(n) && rules.valid(n)) ? rules.total(nums) : null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (total === null) {
      setError(rules.hint);
      const wrong = nums.findIndex((n) => !Number.isFinite(n) || !rules.valid(n));
      e.currentTarget.querySelectorAll('input')[wrong]?.select();
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await db()
      .from('mock_scores')
      .insert({
        course_id: program,
        week: form.week ? Number(form.week) : null,
        taken_at: form.taken_at,
        total,
        ...Object.fromEntries(parts.map((p, i) => [p, nums[i]])),
      });
    setBusy(false);
    if (err) {
      setError(errorMessage(err));
      return;
    }
    toast(`Đã lưu ${total} điểm`);
    onSaved();
  };

  const set = (key: string) => (e: { target: { value: string } }) => {
    setError(null);
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  return (
    <form onSubmit={(e) => void submit(e)}>
      <div className="grid grid-cols-2 gap-3">
        {parts.map((p) => (
          <Field key={p} label={PART_LABEL[p]}>
            <input
              className={inputClass}
              inputMode="decimal"
              autoComplete="off"
              required
              value={form[p] ?? ''}
              onChange={set(p)}
            />
          </Field>
        ))}
        <Field label="Ngày thi">
          <input
            type="date"
            className={inputClass}
            required
            max={todayVN()}
            value={form.taken_at}
            onChange={set('taken_at')}
          />
        </Field>
        <Field label="Tuần">
          <select className={inputClass} value={form.week} onChange={set('week')}>
            <option value="">Không theo tuần</option>
            {roadmaps[program].map((w) => (
              <option key={w.week} value={w.week}>
                Tuần {w.week}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {total !== null ? (
        <p className="mt-3 text-sm text-ink-soft">
          {program === 'ielts' ? 'Overall' : 'Tổng'} <b className="text-lg text-ink tabular-nums">{total}</b>
        </p>
      ) : (
        !error && <p className="mt-3 text-sm text-ink-soft">{rules.hint}</p>
      )}
      {error && (
        <div className="mt-3">
          <ErrorBox message={error} />
        </div>
      )}
      <Button type="submit" className="mt-4 w-full" disabled={busy}>
        {busy ? 'Đang lưu…' : 'Lưu điểm'}
      </Button>
    </form>
  );
}
