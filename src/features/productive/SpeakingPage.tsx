import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FocusHeader } from '../../components/FocusHeader.tsx';
import { IconCheck, IconMic, IconStop, IconVolume } from '../../components/icons.tsx';
import { buttonClass, iconButtonClass } from '../../components/styles.ts';
import { Button, Card, EmptyState, ErrorBox, Notice, ProgressBar } from '../../components/ui.tsx';
import type { SpeakingSet } from '../../content/schema.ts';
import { useAuth } from '../../lib/auth-context.ts';
import { clock } from '../../lib/ielts.ts';
import { speak, speechSupported, stopSpeaking } from '../../lib/speech.ts';
import { percent } from '../../lib/streak.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { useRoadmap } from '../../pages/roadmap/context.ts';
import { IELTS_BASE, speakingSet, type AudioPart } from './data.ts';
import {
  dropUnsavedTakes,
  fileTypeOf,
  keepUnsavedTakes,
  Recording,
  recordingSupported,
  unsavedTakes,
  type Take,
} from './recorder.ts';

const HUB = `${IELTS_BASE}/viet-noi?tab=noi`;

interface Question {
  part: 1 | 2 | 3;
  text: string;
  /** Longest answer; recording stops by itself. */
  maxSeconds: number;
}

function questionsOf(set: SpeakingSet): Question[] {
  return [
    ...set.part1.map((text) => ({ part: 1 as const, text, maxSeconds: 60 })),
    { part: 2 as const, text: set.part2.cue, maxSeconds: set.part2.talk_seconds },
    ...set.part3.map((text) => ({ part: 3 as const, text, maxSeconds: 90 })),
  ];
}

/** How long and how to answer, per part. */
const ADVICE = {
  1: 'Mỗi câu trả lời khoảng 20 đến 30 giây.',
  2: 'Chuẩn bị 1 phút rồi nói đủ 1 đến 2 phút.',
  3: 'Nêu ý kiến kèm lý do và ví dụ.',
} as const;

/** `noi/:setId`: answer each question aloud, listen back, then save the recordings. */
export function SpeakingPage() {
  const { setId = '' } = useParams();
  const { session } = useAuth();
  const set = speakingSet(setId);
  if (!set) {
    return (
      <EmptyState
        title="Không tìm thấy bộ câu hỏi này"
        mood="thinking"
        action={
          <Link to={HUB} className={buttonClass('primary')}>
            Xem các bộ câu hỏi
          </Link>
        }
      />
    );
  }
  const userId = session?.user.id;
  return <Session key={`${userId}:${set.id}`} set={set} userId={userId} />;
}

function Session({ set, userId }: { set: SpeakingSet; userId: string | undefined }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const taskId = params.get('nv');
  const { preview } = useRoadmap();
  const questions = questionsOf(set);
  const keepKey = `${userId}:${set.id}`;
  const [takes, setTakes] = useState<Record<number, Take>>(() => unsavedTakes(keepKey));
  const [active, setActive] = useState<number | null>(null);
  const [submissionId, setSubmissionId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorded = Object.keys(takes).length;

  useEffect(() => stopSpeaking, []);

  // Recordings live in this tab only until they are saved.
  const atRisk = recorded > 0 || active !== null;
  useEffect(() => {
    if (!atRisk) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [atRisk]);

  const addTake = (index: number, take: Take) => {
    if (takes[index]) URL.revokeObjectURL(takes[index].url);
    const next = { ...takes, [index]: take };
    keepUnsavedTakes(keepKey, next);
    setTakes(next);
    setActive(null);
  };

  const save = async () => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      let id = submissionId;
      if (id === null) {
        const { data, error: err } = await db()
          .from('submissions')
          .insert({ course_id: 'ielts', kind: 'speaking', prompt_id: set.id, task_id: taskId, shared: true })
          .select('id')
          .single();
        if (err) throw err;
        id = (data as { id: number }).id;
        setSubmissionId(id);
      }
      const audio: AudioPart[] = [];
      for (const [index, take] of Object.entries(takes).sort(([a], [b]) => Number(a) - Number(b))) {
        const q = questions[Number(index)];
        const { ext, contentType } = fileTypeOf(take.blob.type);
        const path = `${userId}/${id}/${Number(index) + 1}.${ext}`;
        const { error: upErr } = await db()
          .storage.from('speaking')
          .upload(path, take.blob, { contentType, upsert: true });
        if (upErr) throw upErr;
        audio.push({ part: q.part, question: q.text, path, seconds: take.seconds });
      }
      const { error: updErr } = await db()
        .from('submissions')
        .update({ audio, seconds: audio.reduce((s, a) => s + a.seconds, 0) })
        .eq('id', id);
      if (updErr) throw updErr;
      dropUnsavedTakes(keepKey);
      navigate(`${IELTS_BASE}/bai/${id}`, { replace: true });
    } catch (e) {
      setError(`Chưa lưu được bài nói, bản ghi vẫn còn trên trang này. ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <FocusHeader to={HUB} back="Viết & Nói" title={set.topic_vi} note="Speaking, trả lời như đang thi" />
      {!recordingSupported && (
        <div className="mb-4">
          <Notice>
            Trình duyệt này không ghi âm được. Hãy mở trang bằng Chrome, Edge hoặc Safari bản mới.
          </Notice>
        </div>
      )}

      <div className="space-y-6">
        {([1, 2, 3] as const).map((part) => (
          <section key={part}>
            <h2 className="font-semibold text-ink">Part {part}</h2>
            <p className="mb-2 text-sm text-ink-soft">{ADVICE[part]}</p>
            {part === 2 && <CueCard set={set} />}
            <Card className="!p-0">
              <ol className="divide-y divide-line">
                {questions.map((q, i) =>
                  q.part === part ? (
                    <QuestionRow
                      key={i}
                      index={i}
                      question={q}
                      take={takes[i]}
                      disabled={!recordingSupported || preview || busy || (active !== null && active !== i)}
                      quiet={active !== null}
                      onStart={() => {
                        setError(null);
                        setActive(i);
                      }}
                      onTake={(take) => addTake(i, take)}
                      onError={(message) => {
                        setActive(null);
                        setError(message);
                      }}
                    />
                  ) : null,
                )}
              </ol>
            </Card>
          </section>
        ))}
      </div>

      <p className="mt-4 text-sm text-ink-soft">
        Bài lưu xong được chia sẻ với bạn cùng khóa để nghe và chấm chéo. Có thể tắt chia sẻ trong trang bài
        nộp.
      </p>
      <div className="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur">
        {error && (
          <div className="mb-3">
            <ErrorBox message={error} />
          </div>
        )}
        <ProgressBar value={percent(recorded, questions.length)} label="Số câu đã ghi âm" />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-sm text-ink-soft tabular-nums">
            Đã ghi {recorded}/{questions.length} câu
          </span>
          <Button onClick={() => void save()} disabled={busy || recorded === 0 || active !== null || !userId}>
            {busy ? 'Đang lưu…' : 'Lưu bài nói'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CueCard({ set }: { set: SpeakingSet }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null || left <= 0) return;
    const id = window.setTimeout(() => setLeft((s) => (s === null ? null : s - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [left]);
  return (
    <Card variant="soft" className="mb-3">
      <div lang="en">
        <p className="font-medium text-ink">{set.part2.cue}</p>
        <p className="mt-2 text-sm text-ink-soft">You should say:</p>
        <ul className="mt-1 list-disc pl-5 text-sm text-ink">
          {set.part2.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </div>
      <div className="mt-3 flex min-h-11 items-center gap-2 text-sm">
        {left === null ? (
          <Button size="sm" variant="secondary" onClick={() => setLeft(set.part2.prep_seconds)}>
            Bắt đầu {set.part2.prep_seconds / 60} phút chuẩn bị
          </Button>
        ) : left > 0 ? (
          <p className="text-ink-soft">
            Còn{' '}
            <b role="timer" className="text-base text-ink tabular-nums">
              {clock(left)}
            </b>{' '}
            để chuẩn bị. Ghi vài từ khóa ra giấy.
          </p>
        ) : (
          <p role="status" className="font-medium text-ok-ink">
            Hết giờ chuẩn bị. Bấm Ghi âm rồi nói.
          </p>
        )}
      </div>
    </Card>
  );
}

function QuestionRow({
  index,
  question,
  take,
  disabled,
  quiet,
  onStart,
  onTake,
  onError,
}: {
  index: number;
  question: Question;
  take: Take | undefined;
  disabled: boolean;
  /** The microphone is on, so nothing may be read aloud. */
  quiet: boolean;
  onStart(): void;
  onTake(take: Take): void;
  onError(message: string): void;
}) {
  const recording = useRef<Recording | null>(null);
  const gone = useRef(false);
  const [elapsed, setElapsed] = useState<number | null>(null);

  const stop = async () => {
    const r = recording.current;
    recording.current = null;
    setElapsed(null);
    if (r) onTake(await r.stop());
  };

  // Count the seconds, and stop at the limit.
  useEffect(() => {
    if (elapsed === null) return;
    const id = window.setTimeout(() => {
      if (elapsed + 1 >= question.maxSeconds) void stop();
      else setElapsed(elapsed + 1);
    }, 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stop() reads the recording ref
  }, [elapsed, question.maxSeconds]);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      recording.current?.cancel();
    };
  }, []);

  const start = async () => {
    onStart();
    stopSpeaking();
    const r = new Recording();
    try {
      await r.start();
      // The learner may have left while the browser was asking for the microphone.
      if (gone.current) {
        r.cancel();
        return;
      }
      recording.current = r;
      setElapsed(0);
    } catch {
      onError('Không mở được micro. Hãy cho phép trang dùng micro trong trình duyệt rồi thử lại.');
    }
  };

  return (
    <li className="p-4 sm:px-5">
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
            take ? 'bg-ok text-on-solid' : 'bg-muted text-ink-soft'
          }`}
        >
          {take ? <IconCheck size={13} strokeWidth={3} /> : index + 1}
        </span>
        <p lang={question.part === 2 ? undefined : 'en'} className="min-w-0 flex-1 text-ink">
          {question.part === 2 ? 'Nói theo thẻ gợi ý ở trên' : question.text}
          {take && <span className="sr-only"> (đã ghi âm)</span>}
        </p>
        {speechSupported && question.part !== 2 && (
          <button
            type="button"
            onClick={() => speak(question.text, 'en-GB')}
            disabled={quiet}
            aria-label={`Nghe câu hỏi ${index + 1}`}
            title="Nghe câu hỏi"
            className={`-my-2 -mr-2 enabled:!text-brand-ink ${iconButtonClass}`}
          >
            <IconVolume size={20} />
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 sm:pl-9">
        {elapsed === null ? (
          <Button
            size="sm"
            variant={take ? 'secondary' : 'soft'}
            onClick={() => void start()}
            disabled={disabled}
          >
            <IconMic size={16} /> {take ? 'Ghi lại' : 'Ghi âm'}
          </Button>
        ) : (
          <>
            <Button size="sm" variant="danger" onClick={() => void stop()}>
              <IconStop size={16} /> Dừng
            </Button>
            <span className="flex items-center gap-2 text-sm text-ink tabular-nums">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-bad" aria-hidden="true" />
              Đang ghi {clock(elapsed)}/{clock(question.maxSeconds)}
            </span>
          </>
        )}
        {take && elapsed === null && (
          <audio
            controls
            src={take.url}
            aria-label={`Bản ghi câu ${index + 1}, dài ${clock(take.seconds)}`}
            className="h-11 w-full max-w-sm sm:w-auto sm:flex-1"
          />
        )}
        {!take && elapsed === null && (
          <span className="text-xs text-ink-muted tabular-nums">Tối đa {clock(question.maxSeconds)}</span>
        )}
      </div>
    </li>
  );
}
