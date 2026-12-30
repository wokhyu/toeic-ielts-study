import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Mascot } from '../../components/art/Mascot.tsx';
import { Confetti } from '../../components/effects.tsx';
import { IconCheck } from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { buttonClass } from '../../components/styles.ts';
import { Card, ErrorBox, PageSkeleton, ProgressRing } from '../../components/ui.tsx';
import { roadmaps } from '../../content/index.ts';
import type { Task } from '../../content/schema.ts';
import { groupByStimulus } from '../../lib/bank.ts';
import { findTask, mockTaskFor } from '../../lib/roadmap.ts';
import { db } from '../../lib/supabase.ts';
import type { CourseId } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { useBank } from './context.ts';
import { loadQuestions, type AnswerKey, type OtQuestion, type Response } from './data.ts';
import { QuestionView } from './QuestionView.tsx';
import { attemptScore, type AttemptSummary } from './results.ts';
import { StimulusView } from './StimulusView.tsx';

interface ReviewRow {
  question_id: number;
  response: Response;
  is_correct: boolean | null;
  score: number | null;
  answer_key: AnswerKey;
  solution_html: string;
}

/** The roadmap task a submitted attempt ticked: its own task, or the mock task of the mock's week. */
async function tickedTask(course: CourseId, attempt: AttemptSummary): Promise<Task | undefined> {
  if (course === 'on-tap-11' || !attempt.submitted_at) return undefined;
  if (attempt.task_id) return findTask(roadmaps[course], attempt.task_id)?.task;
  if (!attempt.mock_test_id) return undefined;
  const { data } = await db()
    .from('ot_mock_tests')
    .select('week')
    .eq('id', attempt.mock_test_id)
    .maybeSingle();
  const week = (data?.week as number | null | undefined) ?? null;
  return week ? mockTaskFor(roadmaps[course], week) : undefined;
}

export function ResultPage() {
  const attemptId = Number(useParams().attemptId);
  const { course, base } = useBank();
  const load = useCallback(async () => {
    const attempt = unwrap(
      await db()
        .from('ot_attempts')
        .select('id, mode, submitted_at, score, max_score, config, task_id, mock_test_id')
        .eq('id', attemptId)
        .single(),
    ) as AttemptSummary;
    const rows = unwrap(await db().rpc('ot_attempt_review', { p_attempt: attemptId })) as ReviewRow[];
    const questions = await loadQuestions(rows.map((r) => r.question_id));
    return { attempt, rows, questions, task: await tickedTask(course, attempt) };
  }, [attemptId, course]);
  const { data, loading, error, reload } = useAsync(load);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;

  const correct = data.rows.filter((r) => r.is_correct).length;
  const sections = data.attempt.config?.sections;
  const graded = data.rows.filter((r) => r.is_correct !== null).length;
  const ratio = graded > 0 ? (correct / graded) * 100 : 0;
  const mood = ratio >= 80 ? 'cheer' : ratio >= 50 ? 'happy' : 'thinking';
  const message =
    ratio >= 80
      ? 'Xuất sắc! Bạn nắm phần này rất chắc.'
      : ratio >= 50
        ? 'Khá lắm! Xem lại các câu sai bên dưới để lên điểm nhé.'
        : 'Bắt đầu vậy là tốt rồi. Đọc kỹ lời giải, các câu sai sẽ quay lại ở mục Ôn lại.';

  return (
    <div className="space-y-6">
      <Card variant="hero" className="relative overflow-hidden">
        <Confetti fire={ratio >= 80 ? attemptId : 0} pieces={26} />
        <div className="flex flex-wrap items-center gap-4">
          <Mascot mood={mood} size={84} decorative />
          <div className="min-w-0 flex-1 basis-52">
            <p className="text-3xl font-semibold text-ink">{attemptScore(course, data.attempt)}</p>
            <p className="mt-1 text-sm text-ink-soft">{message}</p>
          </div>
          {graded > 0 && (
            <span className="max-sm:sr-only">
              <ProgressRing value={ratio} size={84} stroke={9} label="Tỉ lệ câu đúng">
                {correct}/{graded}
              </ProgressRing>
            </span>
          )}
        </div>
        {sections && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {Object.entries(sections).map(([key, s]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 text-sm ring-1 ring-line"
              >
                <span>
                  <span className="block font-medium text-ink">{s.label}</span>
                  <span className="text-ink-soft">
                    {s.raw}/{s.max} câu đúng
                  </span>
                </span>
                <span className="text-lg font-semibold text-ink tabular-nums">
                  {course === 'ielts' ? `Band ${Number(s.scaled).toFixed(1)}` : s.scaled}
                </span>
              </div>
            ))}
            <p className="text-xs text-ink-muted sm:col-span-2">
              Điểm quy đổi là ước lượng theo bảng của đề này, không phải điểm thi chính thức. Đã lưu vào trang
              Điểm thi thử.
            </p>
          </div>
        )}
        {data.task && (
          <p className="mt-3 flex items-center gap-2 rounded-2xl bg-ok-soft p-3 text-sm text-ok-ink">
            <IconCheck size={16} strokeWidth={3} className="shrink-0" />
            <span>
              Đã tích việc <b>{data.task.title}</b>
            </span>
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {data.task && (
            <Link to={`/c/${course}/hom-nay`} className={buttonClass('primary')}>
              Về trang Hôm nay
            </Link>
          )}
          <Link to={`${base}/thi-thu`} className={buttonClass(data.task ? 'secondary' : 'primary')}>
            Thi bài khác
          </Link>
          {correct < graded && (
            <Link to={`${base}/on-lai`} className={buttonClass('ghost')}>
              Đến mục Ôn lại
            </Link>
          )}
        </div>
      </Card>
      <Answers rows={data.rows} questions={data.questions} />
    </div>
  );
}

/** Every question with its key; the ones to learn from come first. */
function Answers({ rows, questions }: { rows: ReviewRow[]; questions: OtQuestion[] }) {
  const byId = new Map(rows.map((r) => [r.question_id, r]));
  const missed = rows.filter((r) => !r.is_correct).length;
  const [show, setShow] = useState<'missed' | 'all'>(missed > 0 ? 'missed' : 'all');
  const groups = groupByStimulus(questions)
    .map((g) => ({
      ...g,
      items: show === 'all' ? g.items : g.items.filter(({ q }) => !byId.get(q.id)?.is_correct),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">Xem lại bài</h2>
        {missed > 0 && missed < rows.length && (
          <Segmented
            label="Hiện câu nào"
            value={show}
            onChange={(v) => setShow(v)}
            options={[
              { value: 'missed', label: `Câu sai (${missed})` },
              { value: 'all', label: `Tất cả (${rows.length})` },
            ]}
          />
        )}
      </div>
      <div className="space-y-4">
        {groups.map((g) => (
          <Card key={g.items[0].q.id}>
            <div className={g.stimulus?.kind === 'passage' ? 'grid gap-4 md:grid-cols-2' : 'space-y-4'}>
              {g.stimulus && <StimulusView stimulus={g.stimulus} showTranscript />}
              <div className="space-y-6">
                {g.items.map(({ q, index }) => {
                  const r = byId.get(q.id);
                  return (
                    <QuestionView
                      key={q.id}
                      q={q}
                      index={index}
                      response={r?.response ?? null}
                      reveal={
                        r
                          ? {
                              answer_key: r.answer_key,
                              solution_html: r.solution_html,
                              is_correct: r.is_correct,
                              score: r.score,
                            }
                          : null
                      }
                    />
                  );
                })}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
