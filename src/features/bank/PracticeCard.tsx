import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Mascot } from '../../components/art/Mascot.tsx';
import { Confetti } from '../../components/effects.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconArrowRight, IconBookmark } from '../../components/icons.tsx';
import { Button, Card, ErrorBox } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth-context.ts';
import { keyText } from '../../lib/bank.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { unwrap } from '../../lib/useAsync.ts';
import { useBank } from './context.ts';
import { hasAnswer, type OtQuestion, type Response, type Reveal } from './data.ts';
import { QuestionView } from './QuestionView.tsx';
import { StimulusView } from './StimulusView.tsx';
import { useAnswerKeys } from './useAnswerKeys.ts';

const PRAISE = ['Chính xác!', 'Giỏi quá!', 'Tuyệt vời!', 'Đúng rồi, tiếp nào!', 'Bé Cú phục bạn luôn!'];
const NUDGE = [
  'Chưa đúng rồi, xem giải thích nhé.',
  'Sai một chút thôi, đọc lời giải rồi thử câu sau.',
  'Không sao, câu này sẽ quay lại để bạn ôn.',
];

/** One question to answer and check. Keyed by question id, so each new question starts clean. */
export function PracticeCard({
  q,
  index,
  onNext,
  mode = 'practice',
  extra,
  task,
  onResult,
  follows = false,
}: {
  q: OtQuestion;
  index: number;
  onNext(): void;
  /** 'review' when the question comes from the due review list; it moves the review schedule. */
  mode?: 'practice' | 'review';
  /** Extra buttons next to the usual ones. */
  extra?: ReactNode;
  /** Roadmap task this answer counts towards ("Làm ngay"). */
  task?: string;
  /** Called with the graded result. */
  onResult?(result: Reveal): void;
  /** The learner came from another question here, so bring them to the top of this one. */
  follows?: boolean;
}) {
  const { session } = useAuth();
  const { course } = useBank();
  const { toast } = useFeedback();
  const userId = session?.user.id;
  const [response, setResponse] = useState<Response>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [bookmarked, setBookmarked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const card = useRef<HTMLDivElement>(null);
  // Time on the question, from first render to "Kiểm tra", stored with the answer.
  const shownAt = useRef(0);

  useEffect(() => {
    shownAt.current = Date.now();
    const el = card.current;
    if (!follows || !el) return;
    // The button that led here is gone; reading starts again at the question.
    el.focus({ preventScroll: true });
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  }, [follows]);

  useEffect(() => {
    if (!userId) return;
    void db()
      .from('ot_bookmarks')
      .select('question_id')
      .eq('question_id', q.id)
      .eq('user_id', userId)
      .then(({ data }) => setBookmarked((data ?? []).length > 0));
  }, [q.id, userId]);

  const check = async () => {
    if (busy.current || !hasAnswer(q, response)) return;
    busy.current = true;
    setError(null);
    try {
      const result = unwrap(
        await db().rpc('ot_answer_practice', {
          p_question: q.id,
          p_response: response,
          p_time_ms: shownAt.current ? Date.now() - shownAt.current : null,
          p_mode: mode,
          ...(task ? { p_task: task } : {}),
        }),
      ) as Reveal;
      setReveal(result);
      onResult?.(result);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      busy.current = false;
    }
  };

  const toggleBookmark = async () => {
    const { data, error: err } = await db().rpc('ot_toggle_bookmark', { p_question: q.id });
    if (err) {
      toast(`Chưa đánh dấu được. ${errorMessage(err)}`, { tone: 'error' });
      return;
    }
    setBookmarked(Boolean(data));
    toast(data ? 'Đã lưu vào mục Ôn lại' : 'Đã bỏ đánh dấu');
  };

  useAnswerKeys({
    labels: q.type === 'mcq' && !reveal ? q.options.map((o) => o.label) : [],
    onPick: setResponse,
    onEnter: () => (reveal ? onNext() : void check()),
  });

  const passage = q.stimulus?.kind === 'passage';
  const checkLabel =
    q.type === 'essay' ? (course === 'on-tap-11' ? 'Xem lời giải' : 'Xem giải thích') : 'Kiểm tra';
  const verdict = reveal && q.type !== 'essay' ? reveal.is_correct : null;
  const answer = q.type === 'mcq' ? keyText(reveal?.answer_key ?? null) : null;

  return (
    <div
      ref={card}
      tabIndex={-1}
      className={`relative scroll-mt-20 focus:outline-none ${verdict === false ? 'animate-shake' : ''}`}
    >
      <Confetti fire={verdict === true ? index : 0} />
      <Card>
        <div className={passage ? 'grid gap-4 md:grid-cols-2' : 'space-y-4'}>
          {q.stimulus && <StimulusView stimulus={q.stimulus} showTranscript={Boolean(reveal)} />}
          <QuestionView q={q} index={index} response={response} onChange={setResponse} reveal={reveal} />
        </div>
        {error && (
          <div className="mt-3">
            <ErrorBox message={error} onRetry={() => void check()} />
          </div>
        )}
        {/* Stays in reach at the bottom of the screen while a long question scrolls. */}
        <div
          className={`sticky bottom-(--bottom-bar) z-10 -mx-4 mt-4 -mb-4 rounded-b-[var(--radius-card)] border-t border-line px-4 py-3 transition-colors sm:-mx-5 sm:-mb-5 sm:flex sm:items-center sm:gap-3 sm:px-5 ${
            verdict === true ? 'bg-ok-soft' : verdict === false ? 'bg-accent-soft' : 'bg-surface'
          }`}
        >
          <div role="status" className="sm:order-2 sm:flex-1">
            {verdict !== null && (
              <div className="mb-3 flex items-center gap-3 sm:mb-0 sm:justify-end">
                <span className="animate-pop">
                  <Mascot mood={verdict ? 'cheer' : 'oops'} size={44} decorative />
                </span>
                <p className={`text-sm font-medium ${verdict ? 'text-ok-ink' : 'text-accent-ink'}`}>
                  {(verdict ? PRAISE : NUDGE)[index % (verdict ? PRAISE.length : NUDGE.length)]}
                  {!verdict && answer && <span className="block">Đáp án đúng là {answer}.</span>}
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1 min-[24rem]:gap-2">
            {/* One button for both steps, so keyboard focus stays on it. */}
            <Button
              className="flex-1 sm:min-w-32"
              disabled={!reveal && !hasAnswer(q, response)}
              onClick={() => (reveal ? onNext() : void check())}
            >
              {reveal ? (
                <>
                  Câu tiếp <IconArrowRight size={16} />
                </>
              ) : (
                checkLabel
              )}
            </Button>
            {!reveal && (
              <Button variant="ghost" className="!px-2.5 min-[24rem]:!px-4" onClick={onNext}>
                Bỏ qua
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => void toggleBookmark()}
              aria-label="Đánh dấu câu này"
              aria-pressed={bookmarked}
              title={bookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu để ôn lại'}
              className={`!px-3 ${bookmarked ? '!text-accent-ink' : ''}`}
            >
              <IconBookmark size={18} filled={bookmarked} />
            </Button>
            {extra}
          </div>
        </div>
      </Card>
    </div>
  );
}
