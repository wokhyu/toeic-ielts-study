import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Mascot } from '../../components/art/Mascot.tsx';
import { Choice } from '../../components/Choice.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconCheck, IconPencil, IconTarget, IconX } from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { SpeakButton } from '../../components/Speak.tsx';
import { buttonClass } from '../../components/styles.ts';
import {
  Badge,
  Button,
  Card,
  ErrorBox,
  Field,
  inputClass,
  Notice,
  ProgressBar,
} from '../../components/ui.tsx';
import { placementTests, productiveTest, scoring, trackInfo } from '../../content/index.ts';
import type { PlacementQuestion, RubricCriterion, TestedProgram, Track } from '../../content/schema.ts';
import { useAuth } from '../../lib/auth-context.ts';
import { nextMonday, todayVN } from '../../lib/dates.ts';
import { wordCount } from '../../lib/ielts.ts';
import {
  adjustForProductive,
  clearPlacementDraft,
  countCorrect,
  isValidRealScore,
  readPlacementDraft,
  savePlacementDraft,
  trackFromCorrect,
  trackFromRealScore,
  type Answers,
} from '../../lib/placement.ts';
import { percent } from '../../lib/streak.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { keepBlanks } from '../../lib/text.ts';
import { weekRanges as numberRanges } from '../../lib/week-ranges.ts';
import { useRoadmap } from './context.ts';

type Mode = 'choose' | 'real' | 'test' | 'done';

interface Result {
  track: Track;
  /** Set when the track comes from the test, not from a real score. */
  correct?: number;
  /** The learner's own rating of Writing and Speaking moved the track down one step. */
  lowered?: boolean;
}

/** Consecutive questions sharing a passage or audio script are shown under one heading. */
function groupQuestions(qs: PlacementQuestion[]) {
  const groups: { key: string; questions: PlacementQuestion[] }[] = [];
  for (const q of qs) {
    const key = `${q.section}|${q.part}|${q.audio_script ?? q.passage ?? q.id}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.questions.push(q);
    else groups.push({ key, questions: [q] });
  }
  return groups;
}

const LETTERS = ['A', 'B', 'C', 'D'];
const anchor = (index: number) => `cau-${index}`;

export function PlacementPage({ program }: { program: TestedProgram }) {
  const { enrollment, preview } = useRoadmap();
  const { refresh } = useAuth();
  const { confirm } = useFeedback();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<Mode>(params.get('cach') === 'diem' ? 'real' : 'choose');
  const [draft, setDraft] = useState(() => readPlacementDraft(program));
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const questions = placementTests[program];
  const { answers, writing, speaking, essay } = draft;
  const answeredCount = Object.values(answers).filter(Boolean).length;
  const canSave = !preview && enrollment?.status === 'approved';
  const current = canSave && enrollment.track ? trackInfo(program, enrollment.track) : undefined;

  // The test takes about 40 minutes; leaving the page must not lose it.
  useEffect(() => {
    if (mode === 'test') savePlacementDraft(program, draft);
  }, [program, draft, mode]);

  const save = async (track: Track, row: Record<string, unknown>) => {
    if (!canSave) return;
    const ins = await db()
      .from('placement_results')
      .insert({ course_id: program, track, ...row });
    if (ins.error) throw ins.error;
    const upd = await db()
      .from('enrollments')
      .update({ track, start_date: enrollment?.start_date ?? nextMonday(todayVN()) })
      .eq('course_id', program);
    if (upd.error) throw upd.error;
    await refresh();
  };

  const finish = async (outcome: Result, row: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await save(outcome.track, row);
      clearPlacementDraft(program);
      setResult(outcome);
      setMode('done');
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submitTest = async () => {
    const missing = questions.flatMap((q, i) => (answers[q.id] ? [] : [i + 1]));
    const ok = await confirm({
      title: missing.length > 0 ? `Còn ${missing.length} câu chưa làm` : 'Nộp bài?',
      body:
        missing.length > 0
          ? `Câu ${numberRanges(missing)}. Câu bỏ trống tính là sai, nên có thể bạn bị xếp nhánh thấp hơn.`
          : `Bạn đã làm hết ${questions.length} câu.`,
      confirmLabel: 'Nộp bài',
      cancelLabel: 'Làm tiếp',
    });
    if (!ok) return;
    const correct = countCorrect(questions, answers);
    const byScore = trackFromCorrect(scoring, program, correct);
    const track =
      program === 'ielts' && writing && speaking ? adjustForProductive(byScore, writing, speaking) : byScore;
    void finish(
      { track, correct, lowered: track !== byScore },
      {
        source: 'test',
        answers: { ...answers, writing_self: writing || null, speaking_self: speaking || null, essay },
        correct_count: correct,
        total: questions.length,
      },
    );
  };

  if (mode === 'choose') {
    return (
      <div className="space-y-4">
        {!canSave && (
          <Notice>
            Đang xem trước: làm thử được, nhưng kết quả không được lưu.
            {preview &&
              enrollment?.status !== 'approved' &&
              ' Đăng ký khóa học để lưu kết quả và nhận lộ trình.'}
          </Notice>
        )}
        {current && (
          <Notice>
            Bạn đang học {current.label}, mục tiêu {current.target}. Làm lại bài test hoặc nhập điểm mới có
            thể đổi nhánh; các việc đã tích vẫn giữ nguyên.
          </Notice>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Option
            icon={<IconPencil size={22} />}
            title="Tôi chưa biết trình độ"
            action={
              answeredCount > 0 ? (
                <>
                  <Button onClick={() => setMode('test')}>
                    Làm tiếp ({answeredCount}/{questions.length} câu)
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      clearPlacementDraft(program);
                      setDraft(readPlacementDraft(program));
                      setMode('test');
                    }}
                  >
                    Làm lại từ đầu
                  </Button>
                </>
              ) : (
                <Button onClick={() => setMode('test')}>Làm bài test</Button>
              )
            }
          >
            {questions.length} câu trắc nghiệm
            {program === 'ielts' ? ' và phần tự chấm Writing, Speaking' : ''}, khoảng 40 phút. Phần Listening
            đọc bằng giọng máy. Bài làm dở được giữ trên máy này.
          </Option>
          <Option
            icon={<IconTarget size={22} />}
            title="Tôi đã có điểm thi thật"
            action={
              <Button variant="secondary" onClick={() => setMode('real')}>
                Nhập điểm
              </Button>
            }
          >
            Điểm {program.toUpperCase()} trong 12 tháng gần nhất. Nhập điểm là được xếp nhánh ngay.
          </Option>
        </div>
      </div>
    );
  }

  if (mode === 'real') {
    return (
      <RealScore
        program={program}
        busy={busy}
        error={error}
        onBack={() => {
          setError(null);
          setMode('choose');
        }}
        onSubmit={(score) =>
          void finish(
            { track: trackFromRealScore(scoring, program, score) },
            { source: 'real_score', real_score: score },
          )
        }
      />
    );
  }

  if (mode === 'done' && result) {
    const t = scoring[program].thresholds.find((x) => x.track === result.track)!;
    return (
      <div className="space-y-6">
        <Card variant="hero" className="flex flex-wrap items-center gap-4">
          <Mascot mood="cheer" size={84} decorative />
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="text-xl font-semibold text-ink">{t.label}</h2>
            <p className="mt-1 text-ink-soft">
              Mục tiêu {t.target}
              {result.correct !== undefined && `, bạn đúng ${result.correct}/${questions.length} câu`}.
            </p>
            {result.correct !== undefined && (
              <p className="mt-2 text-sm text-ink-soft">
                Số câu đúng chỉ dùng để xếp nhánh, không quy ra điểm thi chính thức.
                {result.lowered &&
                  ' Phần Writing và Speaking bạn tự chấm đều thấp hơn, nên nhánh được hạ xuống một bậc.'}
              </p>
            )}
          </div>
          {canSave && (
            <Link to={`/c/${program}/hom-nay`} className={buttonClass('primary')}>
              Xem việc hôm nay
            </Link>
          )}
        </Card>
        {result.correct !== undefined && <AnswerReview questions={questions} answers={answers} />}
      </div>
    );
  }

  return (
    <TestSheet
      program={program}
      questions={questions}
      answers={answers}
      answeredCount={answeredCount}
      busy={busy}
      error={error}
      onAnswer={(id, letter) => setDraft((d) => ({ ...d, answers: { ...d.answers, [id]: letter } }))}
      onSubmit={() => void submitTest()}
    >
      {program === 'ielts' && (
        <Card>
          <h2 className="text-lg font-semibold text-ink">Writing và Speaking (tự chấm)</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Không bắt buộc. Nếu cả hai kỹ năng này yếu hơn hai kỹ năng trên, bạn được xếp thấp hơn một nhánh.
          </p>
          <h3 className="mt-4 font-semibold text-ink">
            Writing, {productiveTest.writing.minutes} phút, ít nhất {productiveTest.writing.min_words} từ
          </h3>
          <p className="mt-1 text-sm">{productiveTest.writing.prompt}</p>
          <textarea
            className={`${inputClass} mt-3 h-40`}
            aria-label="Bài viết"
            value={essay}
            onChange={(e) => setDraft((d) => ({ ...d, essay: e.target.value }))}
            placeholder="Viết bài ở đây"
          />
          <p className="mt-1 text-xs text-ink-muted tabular-nums">{wordCount(essay)} từ</p>
          <Rubric
            name="writing"
            criteria={productiveTest.writing.rubric}
            value={writing}
            onChange={(t) => setDraft((d) => ({ ...d, writing: t }))}
          />

          <h3 className="mt-6 font-semibold text-ink">Speaking</h3>
          <div className="mt-1 text-sm">
            <p>
              <b>Part 1:</b> trả lời to từng câu và tự ghi âm.
            </p>
            <ul className="mt-1 ml-5 list-disc">
              {productiveTest.speaking.part1.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <p className="mt-2">
              <b>Part 2:</b> chuẩn bị {productiveTest.speaking.part2.prep_seconds} giây, nói{' '}
              {productiveTest.speaking.part2.talk_seconds / 60} phút. {productiveTest.speaking.part2.cue} You
              should say: {productiveTest.speaking.part2.bullets.join('; ')}.
            </p>
          </div>
          <Rubric
            name="speaking"
            criteria={productiveTest.speaking.rubric}
            value={speaking}
            onChange={(t) => setDraft((d) => ({ ...d, speaking: t }))}
          />
        </Card>
      )}
    </TestSheet>
  );
}

function Option({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <Card className="flex flex-col">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand-ink">
        {icon}
      </span>
      <h2 className="mt-3 text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-1 flex-1 text-sm text-ink-soft">{children}</p>
      <div className="mt-4 flex flex-wrap gap-2">{action}</div>
    </Card>
  );
}

function RealScore({
  program,
  busy,
  error,
  onBack,
  onSubmit,
}: {
  program: TestedProgram;
  busy: boolean;
  error: string | null;
  onBack(): void;
  onSubmit(score: number): void;
}) {
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);
  const rule = program === 'toeic' ? 'Điểm TOEIC từ 10 đến 990, bước 5.' : 'Band IELTS từ 0 đến 9, bước 0.5.';
  return (
    <Card className="max-w-md">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const score = text.trim() === '' ? Number.NaN : Number(text.replace(',', '.'));
          const ok = isValidRealScore(program, score);
          setInvalid(!ok);
          if (ok) onSubmit(score);
        }}
      >
        <Field label={program === 'toeic' ? 'Tổng điểm TOEIC' : 'Overall band IELTS'} hint={rule}>
          <input
            className={inputClass}
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            aria-invalid={invalid}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setInvalid(false);
            }}
          />
        </Field>
        {(invalid || error) && (
          <div className="mt-3">
            <ErrorBox message={error ?? `Điểm này chưa đúng. ${rule}`} />
          </div>
        )}
        <div className="mt-4 flex gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? 'Đang lưu…' : 'Xếp nhánh'}
          </Button>
          <Button variant="ghost" onClick={onBack}>
            Quay lại
          </Button>
        </div>
      </form>
    </Card>
  );
}

function TestSheet({
  program,
  questions,
  answers,
  answeredCount,
  busy,
  error,
  onAnswer,
  onSubmit,
  children,
}: {
  program: TestedProgram;
  questions: PlacementQuestion[];
  answers: Answers;
  answeredCount: number;
  busy: boolean;
  error: string | null;
  onAnswer(id: string, letter: string): void;
  onSubmit(): void;
  /** Extra parts of the test, after the questions. */
  children?: ReactNode;
}) {
  const groups = useMemo(() => groupQuestions(questions), [questions]);
  const nextOpen = questions.findIndex((q) => !answers[q.id]) + 1;
  const goTo = (index: number) => {
    const el = document.getElementById(anchor(index));
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
  };

  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const first = g.questions[0];
        return (
          <Card key={g.key}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge color="blue">
                {first.section === 'listening' ? 'Listening' : 'Reading'} {program === 'toeic' ? 'Part ' : ''}
                {first.part}
              </Badge>
              {first.audio_script && first.voice && (
                <SpeakButton text={first.audio_script} lang={first.voice} />
              )}
            </div>
            <div className={first.passage ? 'grid gap-5 md:grid-cols-2' : ''}>
              {first.passage && (
                <pre className="self-start rounded-2xl bg-subtle p-4 font-sans text-base leading-relaxed whitespace-pre-wrap ring-1 ring-line md:sticky md:top-20 md:max-h-[calc(100dvh-10rem)] md:overflow-y-auto">
                  {first.passage}
                </pre>
              )}
              <ol className="space-y-6">
                {g.questions.map((q) => {
                  const index = questions.indexOf(q) + 1;
                  return (
                    <li key={q.id} id={anchor(index)} tabIndex={-1} className="focus:outline-none">
                      <p id={`${q.id}-text`} className="font-medium text-ink">
                        {index}. {keepBlanks(q.question)}
                      </p>
                      <div role="radiogroup" aria-labelledby={`${q.id}-text`} className="mt-2.5 grid gap-2">
                        {q.options.map((opt, i) => (
                          <Choice
                            key={opt}
                            name={q.id}
                            label={LETTERS[i]}
                            picked={answers[q.id] === LETTERS[i]}
                            onPick={() => onAnswer(q.id, LETTERS[i])}
                          >
                            {opt}
                          </Choice>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Card>
        );
      })}

      {children}

      <div className="sticky bottom-(--bottom-bar) z-10 -mx-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur">
        {error && (
          <div className="mb-3">
            <ErrorBox message={error} onRetry={onSubmit} />
          </div>
        )}
        <ProgressBar value={percent(answeredCount, questions.length)} label="Số câu đã trả lời" />
        <div className="mt-2 flex items-center gap-2">
          <span className="mr-auto text-sm text-ink-soft tabular-nums">
            {answeredCount}/{questions.length} câu
          </span>
          {answeredCount > 0 && nextOpen > 0 && (
            <Button variant="ghost" onClick={() => goTo(nextOpen)}>
              Đến câu {nextOpen}
            </Button>
          )}
          <Button onClick={onSubmit} disabled={busy}>
            {busy ? 'Đang nộp…' : 'Nộp bài'}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Level descriptions side by side; the column headings are the choice. */
function Rubric({
  name,
  criteria,
  value,
  onChange,
}: {
  name: string;
  criteria: RubricCriterion[];
  value: Track | '';
  onChange: (t: Track) => void;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium text-ink">Bài của bạn gần mức nào nhất?</legend>
      <div className="mt-2 grid gap-2 md:grid-cols-3">
        {(['A', 'B', 'C'] as const).map((t) => (
          <Choice key={t} name={`muc-${name}`} label={t} picked={value === t} onPick={() => onChange(t)}>
            <span className="space-y-1.5">
              {criteria.map((c) => (
                <span key={c.name} className="block">
                  <span className="block text-xs text-ink-muted">{c.name}</span>
                  {c.levels[t]}
                </span>
              ))}
            </span>
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

function AnswerReview({ questions, answers }: { questions: PlacementQuestion[]; answers: Answers }) {
  const wrong = questions.filter((q) => answers[q.id] !== q.answer);
  const [show, setShow] = useState<'wrong' | 'all'>(wrong.length > 0 ? 'wrong' : 'all');
  const shown = show === 'all' ? questions : wrong;
  const text = (q: PlacementQuestion, letter: string | undefined) =>
    letter ? `${letter}. ${q.options[LETTERS.indexOf(letter)]}` : 'bỏ trống';
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">Đáp án và giải thích</h2>
        {wrong.length > 0 && wrong.length < questions.length && (
          <Segmented
            label="Hiện câu nào"
            value={show}
            onChange={(v) => setShow(v)}
            options={[
              { value: 'wrong', label: `Câu sai (${wrong.length})` },
              { value: 'all', label: `Tất cả (${questions.length})` },
            ]}
          />
        )}
      </div>
      <Card className="!py-1">
        <ol className="divide-y divide-line text-sm">
          {shown.map((q) => {
            const ok = answers[q.id] === q.answer;
            return (
              <li key={q.id} className="space-y-1.5 py-4">
                <p className="font-medium text-ink">
                  {questions.indexOf(q) + 1}. {keepBlanks(q.question)}
                </p>
                {!ok && (
                  <p className="flex items-start gap-1.5 text-bad-ink">
                    <IconX size={16} strokeWidth={3} className="mt-0.5 shrink-0" />
                    <span>Bạn chọn: {text(q, answers[q.id])}</span>
                  </p>
                )}
                <p className="flex items-start gap-1.5 text-ok-ink">
                  <IconCheck size={16} strokeWidth={3} className="mt-0.5 shrink-0" />
                  <span>Đáp án: {text(q, q.answer)}</span>
                </p>
                <p className="text-ink-soft">{q.explain_vi}</p>
                {q.audio_script && (
                  <details className="text-ink-soft">
                    <summary className="cursor-pointer font-medium">Xem script</summary>
                    <pre className="mt-1 font-sans whitespace-pre-wrap">{q.audio_script}</pre>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      </Card>
    </section>
  );
}
