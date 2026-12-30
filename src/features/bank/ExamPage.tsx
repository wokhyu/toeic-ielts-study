import { memo, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Dialog } from '../../components/Dialog.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconChevronDown, IconClock, IconX } from '../../components/icons.tsx';
import { iconButtonClass } from '../../components/styles.ts';
import { Button, Card, ErrorBox, PageSkeleton, ProgressBar } from '../../components/ui.tsx';
import { createAutosave, Rejected, type SaveState } from '../../lib/autosave.ts';
import { groupByStimulus } from '../../lib/bank.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { weekRanges as numberRanges } from '../../lib/week-ranges.ts';
import { useBank } from './context.ts';
import { hasAnswer, idsFrom, loadQuestions, type OtQuestion, type Response } from './data.ts';
import { QuestionView } from './QuestionView.tsx';
import { StimulusView } from './StimulusView.tsx';

interface Attempt {
  id: number;
  mode: 'exam' | 'mock';
  deadline_at: string | null;
  submitted_at: string | null;
}

/** Typed answers are saved once the learner pauses, not on every key. */
const TYPING_MS = 600;
const RETRY_MS = 5000;
const MINUTE = 60_000;

const anchor = (index: number) => `cau-${index}`;

/** `thi-thu/:attemptId`: an exam in progress. Answers are saved as they are given. */
export function ExamPage() {
  const attemptId = Number(useParams().attemptId);
  return <Exam key={attemptId} attemptId={attemptId} />;
}

function Exam({ attemptId }: { attemptId: number }) {
  const navigate = useNavigate();
  const { base } = useBank();
  const { confirm, toast } = useFeedback();
  const [responses, setResponses] = useState<Record<number, Response>>({});
  const [saving, setSaving] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** The server takes no more answers: handed in from another tab, or its clock is ahead of this one. */
  const [closed, setClosed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const submitted = useRef(false);

  const [saver] = useState(() =>
    createAutosave<number, Response>(
      async (questionId, response) => {
        const ok = unwrap(
          await db().rpc('ot_save_answer', {
            p_attempt: attemptId,
            p_question: questionId,
            p_response: response,
          }),
        ) as boolean;
        if (!ok) throw new Rejected('Bài thi đã hết giờ hoặc đã nộp.');
      },
      (state, error) => {
        setSaving(state);
        if (state === 'failed') setSaveError(errorMessage(error));
        if (state === 'saved') setSaveError(null);
        if (error instanceof Rejected) setClosed(true);
      },
    ),
  );
  // An answer typed just before leaving is still sent.
  useEffect(() => () => void saver.flush(), [saver]);

  const load = useCallback(async () => {
    const attempt = unwrap(
      await db()
        .from('ot_attempts')
        .select('id, mode, deadline_at, submitted_at')
        .eq('id', attemptId)
        .single(),
    ) as Attempt;
    const ids = idsFrom(
      unwrap(await db().rpc('ot_attempt_questions', { p_attempt: attemptId })),
      'ot_attempt_questions',
    );
    const [questions, saved] = await Promise.all([
      loadQuestions(ids),
      db().from('ot_attempt_answers').select('question_id, response').eq('attempt_id', attemptId),
    ]);
    const initial: Record<number, Response> = {};
    for (const r of unwrap(saved) as { question_id: number; response: Response }[])
      initial[r.question_id] = r.response;
    setResponses(initial);
    return { attempt, questions };
  }, [attemptId]);
  const { data, loading, error, reload } = useAsync(load);

  const change = useCallback(
    (q: OtQuestion, response: Response) => {
      setResponses((m) => ({ ...m, [q.id]: response }));
      saver.set(q.id, response, q.type === 'short' ? TYPING_MS : 0);
    },
    [saver],
  );

  const submit = async (reason: 'asked' | 'time' | 'closed') => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    setSubmitError(null);
    const saved = await saver.flush();
    // Out of time there is nothing left to fix, so what reached the server is handed in.
    const err =
      saved || reason !== 'asked'
        ? (await db().rpc('ot_submit_exam', { p_attempt: attemptId })).error
        : new Error('Câu trả lời cuối chưa lưu được. Kiểm tra mạng rồi nộp lại.');
    if (err) {
      submitted.current = false;
      setSubmitting(false);
      setSubmitError(errorMessage(err));
      return;
    }
    toast(
      reason === 'time'
        ? 'Hết giờ, bài đã tự nộp'
        : reason === 'closed'
          ? 'Bài thi này đã được nộp'
          : 'Đã nộp bài',
    );
    navigate(`${base}/ket-qua/${attemptId}`, { replace: true });
  };
  useHandIn(closed, () => void submit('closed'));

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;
  if (data.attempt.submitted_at) return <Navigate to={`${base}/ket-qua/${attemptId}`} replace />;

  const { questions } = data;
  const deadline = data.attempt.deadline_at ? new Date(data.attempt.deadline_at).getTime() : null;
  const done = questions.map((q) => q.type !== 'essay' && hasAnswer(q, responses[q.id] ?? null));
  const answered = done.filter(Boolean).length;
  const missing = questions.flatMap((q, i) => (q.type === 'essay' || done[i] ? [] : [i + 1]));

  const askToSubmit = async () => {
    const ok = await confirm({
      title: missing.length > 0 ? `Còn ${missing.length} câu chưa làm` : 'Nộp bài?',
      body: (
        <>
          {missing.length > 0 ? `Câu ${numberRanges(missing)}.` : `Bạn đã làm hết ${questions.length} câu.`}{' '}
          Nộp rồi thì không sửa được nữa.
        </>
      ),
      confirmLabel: 'Nộp bài',
      cancelLabel: 'Làm tiếp',
    });
    if (ok) void submit('asked');
  };

  const askToLeave = async () => {
    const ok = await confirm({
      title: 'Rời bài thi?',
      body: deadline
        ? 'Câu đã làm được lưu, nhưng đồng hồ vẫn chạy. Vào lại từ trang Thi thử trước khi hết giờ để làm tiếp.'
        : 'Câu đã làm được lưu. Vào lại từ trang Thi thử để làm tiếp.',
      confirmLabel: 'Rời bài thi',
      cancelLabel: 'Làm tiếp',
    });
    if (ok) navigate(`${base}/thi-thu`);
  };

  const goTo = (index: number) => {
    setPaletteOpen(false);
    // After the dialog has closed and handed focus back.
    setTimeout(() => {
      const el = document.getElementById(anchor(index));
      el?.scrollIntoView({ block: 'start' });
      el?.focus({ preventScroll: true });
    });
  };

  return (
    // The bar at the top is about 5rem high; passages and jumps stop below it.
    <div style={{ '--passage-top': '5.5rem' } as CSSProperties}>
      <h1 className="sr-only">Bài thi đang làm</h1>
      <div
        data-top-bar
        className="sticky top-0 z-20 -mx-4 -mt-5 mb-4 border-b border-line bg-canvas/95 px-4 py-2 backdrop-blur sm:-mt-6"
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => void askToLeave()}
            aria-label="Rời bài thi"
            title="Rời bài thi"
            className={`-ml-2 ${iconButtonClass}`}
          >
            <IconX size={20} />
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setPaletteOpen(true)}
            className="mr-auto inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm text-ink-soft tabular-nums transition hover:bg-muted pointer-coarse:min-h-11"
          >
            <span>
              <span className="max-sm:sr-only">Đã làm </span>
              <b className="text-ink">{answered}</b>/{questions.length} câu
            </span>
            <IconChevronDown size={16} />
          </button>
          <span className="hidden text-xs text-ink-muted md:inline">
            {saving === 'saving' ? 'Đang lưu…' : saving === 'saved' && answered > 0 ? 'Đã lưu' : ''}
          </span>
          {deadline && <ExamClock deadline={deadline} onTimeUp={() => void submit('time')} />}
          <Button onClick={() => void askToSubmit()} disabled={submitting}>
            {submitting ? 'Đang nộp…' : 'Nộp bài'}
          </Button>
        </div>
        <div className="mt-2">
          <ProgressBar
            value={questions.length ? (answered / questions.length) * 100 : 0}
            label="Số câu đã làm"
          />
        </div>
        {(submitError ?? saveError) && (
          <div className="mt-2">
            <ErrorBox
              message={submitError ?? `Chưa lưu được câu trả lời. ${saveError}`}
              onRetry={() =>
                void (submitError || closed
                  ? submit(deadline !== null && Date.now() >= deadline ? 'time' : 'asked')
                  : saver.flush())
              }
            />
          </div>
        )}
      </div>

      <div className="space-y-4">
        {groupByStimulus(questions).map((g) => (
          <Card key={g.items[0].q.id}>
            <div className={g.stimulus?.kind === 'passage' ? 'grid gap-4 md:grid-cols-2' : 'space-y-4'}>
              {g.stimulus && (
                <StimulusView
                  stimulus={g.stimulus}
                  exam={data.attempt.mode === 'mock'}
                  playKey={`plays:${attemptId}:${g.stimulus.id}`}
                />
              )}
              <div className="space-y-6">
                {g.items.map(({ q, index }) => (
                  <ExamQuestion
                    key={q.id}
                    q={q}
                    index={index}
                    response={responses[q.id] ?? null}
                    onChange={change}
                    disabled={submitting}
                  />
                ))}
              </div>
            </div>
          </Card>
        ))}
      </div>
      <div className="mt-6 flex justify-center">
        <Button size="lg" onClick={() => void askToSubmit()} disabled={submitting}>
          {submitting ? 'Đang nộp…' : 'Nộp bài'}
        </Button>
      </div>

      <Dialog open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Đến câu">
        <p className="mb-3 text-sm text-ink-soft">
          {missing.length > 0
            ? `Còn ${missing.length} câu chưa làm, có viền nhạt.`
            : 'Bạn đã làm hết các câu.'}
        </p>
        <ol className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
          {questions.map((q, i) => (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => goTo(i + 1)}
                aria-label={`Câu ${i + 1}, ${done[i] ? 'đã làm' : 'chưa làm'}`}
                className={`h-11 w-full rounded-lg text-sm font-semibold tabular-nums transition ${
                  done[i]
                    ? 'bg-brand text-on-solid hover:bg-brand-strong'
                    : 'text-ink ring-1 ring-field hover:bg-subtle'
                }`}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </Dialog>
    </div>
  );
}

/** Memoised: an exam has up to a hundred of these, and answering one leaves the others alone. */
const ExamQuestion = memo(function ExamQuestion({
  q,
  index,
  response,
  onChange,
  disabled,
}: {
  q: OtQuestion;
  index: number;
  response: Response;
  onChange(q: OtQuestion, r: Response): void;
  disabled: boolean;
}) {
  return (
    <div id={anchor(index)} tabIndex={-1} className="focus:outline-none">
      <QuestionView
        q={q}
        index={index}
        response={response}
        onChange={(r) => onChange(q, r)}
        disabled={disabled}
      />
    </div>
  );
});

/** Hands the exam in once it is over, and tries again while the network is down. */
function useHandIn(over: boolean, handIn: () => void) {
  const latest = useRef(handIn);
  useEffect(() => {
    latest.current = handIn;
  });
  useEffect(() => {
    if (!over) return;
    latest.current();
    const t = setInterval(() => latest.current(), RETRY_MS);
    return () => clearInterval(t);
  }, [over]);
}

function formatClock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** Counts down on its own, so the questions are not drawn again every second. */
function ExamClock({ deadline, onTimeUp }: { deadline: number; onTimeUp(): void }) {
  const { toast } = useFeedback();
  const [now, setNow] = useState(() => Date.now());
  const left = deadline - now;
  const warning = left <= MINUTE ? 1 : left <= 5 * MINUTE ? 5 : null;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useHandIn(left <= 0, onTimeUp);

  const warned = useRef(warning);
  useEffect(() => {
    if (warned.current === warning) return;
    warned.current = warning;
    if (warning) toast(`Còn ${warning} phút`);
  }, [warning, toast]);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-base font-semibold tabular-nums sm:px-3 ${
        warning === 1
          ? 'bg-bad-soft text-bad-ink'
          : warning === 5
            ? 'bg-warn-soft text-warn-ink'
            : 'bg-brand-soft text-brand-ink'
      }`}
      role="timer"
      aria-label={`Còn ${formatClock(left)}`}
    >
      <IconClock size={16} className="max-[23.75rem]:hidden" /> {formatClock(left)}
    </span>
  );
}
