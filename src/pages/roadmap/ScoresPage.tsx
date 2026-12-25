import { useCallback, useState, type FormEvent } from 'react';
import { ScoreTrend } from '../../components/charts/ScoreTrend.tsx';
import { Button, Card, EmptyState, ErrorBox, Field, inputClass, Spinner } from '../../components/ui.tsx';
import { roadmaps } from '../../content/index.ts';
import type { Program } from '../../content/schema.ts';
import { formatDateVN, todayVN } from '../../lib/dates.ts';
import { weekRanges } from '../../lib/week-ranges.ts';
import { ieltsOverall, targetScore } from '../../lib/scores.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import type { MockScore } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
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

export function ScoresPage() {
  const { program, preview, track } = useRoadmap();
  const target = targetScore(program, track);
  const load = useCallback(async () => {
    if (preview) return [] as MockScore[];
    return unwrap(
      await db().from('mock_scores').select('*').eq('course_id', program).order('taken_at').order('id'),
    ) as MockScore[];
  }, [program, preview]);
  const { data, loading, error, reload } = useAsync(load);
  const fields =
    program === 'toeic'
      ? (['listening', 'reading'] as const)
      : (['listening', 'reading', 'writing', 'speaking'] as const);
  const testWeeks = roadmaps[program].filter((w) => w.days.some((d) => d.mock_test)).map((w) => w.week);
  const [form, setForm] = useState<Record<string, string>>({
    week: String(testWeeks[0] ?? ''),
    taken_at: todayVN(),
  });
  const [saveError, setSaveError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    const nums = fields.map((f) => Number((form[f] ?? '').replace(',', '.')));
    const rules = RULES[program];
    if (!nums.every((n) => Number.isFinite(n) && rules.valid(n))) {
      setSaveError(rules.hint);
      return;
    }
    const total = rules.total(nums);
    const row = Object.fromEntries(fields.map((f, i) => [f, nums[i]]));
    const { error: err } = await db()
      .from('mock_scores')
      .insert({
        course_id: program,
        week: form.week ? Number(form.week) : null,
        taken_at: form.taken_at,
        total,
        ...row,
      });
    if (err) setSaveError(errorMessage(err));
    else {
      setForm({ week: '', taken_at: todayVN() });
      reload();
    }
  };

  const remove = async (id: number) => {
    const { error: err } = await db().from('mock_scores').delete().eq('id', id);
    if (err) setSaveError(errorMessage(err));
    reload();
  };

  const rows = data ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <p className="text-sm">
          Làm đề thi thử vào Thứ 7 các tuần {weekRanges(testWeeks)} rồi nhập điểm ở đây. Nguồn đề:{' '}
          <a
            className="text-brand-ink underline"
            href={SOURCES[program].url}
            target="_blank"
            rel="noreferrer"
          >
            {SOURCES[program].label}
          </a>
          .
        </p>
        {!preview && (
          <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={(e) => void submit(e)}>
            <Field label="Tuần">
              <select
                className={inputClass}
                value={form.week}
                onChange={(e) => setForm({ ...form, week: e.target.value })}
              >
                <option value="">Không theo tuần</option>
                {roadmaps[program].map((w) => (
                  <option key={w.week} value={w.week}>
                    Tuần {w.week}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Ngày thi">
              <input
                type="date"
                className={inputClass}
                value={form.taken_at}
                onChange={(e) => setForm({ ...form, taken_at: e.target.value })}
              />
            </Field>
            {fields.map((f) => (
              <Field key={f} label={f[0].toUpperCase() + f.slice(1)}>
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={form[f] ?? ''}
                  onChange={(e) => setForm({ ...form, [f]: e.target.value })}
                />
              </Field>
            ))}
            <div className="flex items-end sm:col-span-3">
              <Button type="submit">Lưu điểm</Button>
            </div>
          </form>
        )}
        {saveError && (
          <div className="mt-3">
            <ErrorBox message={saveError} />
          </div>
        )}
      </Card>

      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} />
      ) : rows.length === 0 ? (
        <EmptyState title="Chưa có điểm thi thử nào" mood="thinking">
          {program === 'french'
            ? 'Nhập điểm đề mẫu DELF ở form phía trên. Biểu đồ tiến bộ sẽ hiện ở đây.'
            : 'Làm đề thi thử trên web hoặc nhập điểm đề ngoài ở form phía trên. Biểu đồ tiến bộ sẽ hiện ở đây.'}
        </EmptyState>
      ) : (
        <>
          <Card>
            <ScoreTrend program={program} rows={rows} target={target} />
          </Card>
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-ink-muted">
                <tr>
                  <th className="p-2">Ngày</th>
                  <th className="p-2">Tuần</th>
                  {fields.map((f) => (
                    <th key={f} className="p-2 capitalize">
                      {f}
                    </th>
                  ))}
                  <th className="p-2">Tổng</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="p-2">{formatDateVN(r.taken_at)}</td>
                    <td className="p-2">{r.week ?? '—'}</td>
                    {fields.map((f) => (
                      <td key={f} className="p-2">
                        {r[f] ?? '—'}
                      </td>
                    ))}
                    <td className="p-2 font-semibold">{r.total}</td>
                    <td className="p-2 text-right">
                      {r.source === 'mock_test' ? (
                        <span className="text-xs text-ink-muted">Chấm trên web</span>
                      ) : (
                        <Button variant="ghost" onClick={() => void remove(r.id)}>
                          Xóa
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
