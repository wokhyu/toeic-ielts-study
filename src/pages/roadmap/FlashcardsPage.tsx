import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconVolume } from '../../components/icons.tsx';
import { buttonClass, iconButtonClass } from '../../components/styles.ts';
import {
  Button,
  EmptyState,
  ErrorBox,
  PageSkeleton,
  ProgressBar,
  selectClass,
} from '../../components/ui.tsx';
import { roadmaps, vocab } from '../../content/index.ts';
import type { Program } from '../../content/schema.ts';
import { todayVN } from '../../lib/dates.ts';
import { positionOn, unitLabel, unitOf } from '../../lib/roadmap.ts';
import { speak, speechSupported, stopSpeaking } from '../../lib/speech.ts';
import { dueCards, newCard, review, type CardState, type Rating } from '../../lib/srs.ts';
import { percent } from '../../lib/streak.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import type { FlashcardReview } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { useRoadmap } from './context.ts';

const RATINGS: { rating: Rating; label: string; tone: string }[] = [
  { rating: 'again', label: 'Quên', tone: 'bg-bad-soft text-bad-ink ring-bad/40' },
  { rating: 'hard', label: 'Khó', tone: 'bg-warn-soft text-warn-ink ring-warn/40' },
  { rating: 'good', label: 'Nhớ', tone: 'bg-brand-soft text-brand-ink ring-brand/40' },
  { rating: 'easy', label: 'Dễ', tone: 'bg-ok-soft text-ok-ink ring-ok/40' },
];

const VOICE: Record<Program, string> = { toeic: 'en-US', ielts: 'en-GB', french: 'fr-FR' };

/** Word classes as the vocabulary files write them. */
const WORD_CLASS: Record<string, string> = {
  n: 'danh từ',
  'n.m': 'danh từ giống đực',
  'n.f': 'danh từ giống cái',
  'n.m.pl': 'danh từ giống đực, số nhiều',
  'n.f.pl': 'danh từ giống cái, số nhiều',
  v: 'động từ',
  'phr v': 'cụm động từ',
  adj: 'tính từ',
  adv: 'trạng từ',
  prép: 'giới từ',
  num: 'số đếm',
  phr: 'cụm từ',
  idiom: 'thành ngữ',
  expr: 'câu nói thường dùng',
};

/** "3 ngày", "2 tháng": when a card comes back. */
function wait(days: number): string {
  return days < 60 ? `${days} ngày` : `${Math.round(days / 30)} tháng`;
}

export function FlashcardsPage() {
  const { program, startDate, preview } = useRoadmap();
  const { toast } = useFeedback();
  const today = todayVN();
  const weeks = roadmaps[program];
  // Decks follow content weeks: an IELTS deck lasts two roadmap weeks.
  const currentUnit = unitOf(weeks, startDate ? positionOn(startDate, today, weeks.length).week : 1);
  const units = useMemo(() => [...new Set(vocab[program].map((c) => c.week))], [program]);
  const [week, setWeek] = useState<number | 'due'>('due');
  const [flipped, setFlipped] = useState(false);
  const [states, setStates] = useState<Map<string, CardState>>(new Map());
  const [index, setIndex] = useState(0);
  const [tally, setTally] = useState<Record<Rating, number>>({ again: 0, hard: 0, good: 0, easy: 0 });

  const load = useCallback(async () => {
    if (preview) return new Map<string, CardState>();
    const rows = unwrap(
      await db().from('flashcard_reviews').select('*').eq('course_id', program),
    ) as FlashcardReview[];
    const m = new Map(rows.map((r) => [r.card_id, r as CardState]));
    setStates(m);
    return m;
  }, [program, preview]);
  const { loading, error, reload } = useAsync(load);

  const deck = useMemo(() => {
    const cards = vocab[program];
    if (week === 'due') {
      // Cards from weeks already reached that are due (new cards count as due).
      return dueCards(cards, states, currentUnit, today);
    }
    return cards.filter((c) => c.week === week);
    // `states` is intentionally read once per deck change so the queue does not reshuffle mid-session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program, week, currentUnit, today, loading]);

  const card = loading ? undefined : deck[index];
  const learned = [...states.values()].filter((s) => s.reps > 0).length;

  const flip = () => setFlipped((f) => !f);
  const rate = async (rating: Rating) => {
    if (!card) return;
    const next = review(states.get(card.id) ?? newCard(today), rating, today);
    setStates((m) => new Map(m).set(card.id, next));
    setTally((t) => ({ ...t, [rating]: t[rating] + 1 }));
    setFlipped(false);
    setIndex((i) => i + 1);
    if (preview) return;
    const { error: err } = await db()
      .from('flashcard_reviews')
      .upsert(
        { course_id: program, card_id: card.id, ...next, last_rating: rating },
        { onConflict: 'user_id,card_id' },
      );
    if (err) toast(`Chưa lưu được thẻ "${card.word}". ${errorMessage(err)}`, { tone: 'error' });
  };
  useCardKeys({ flipped, enabled: Boolean(card), onFlip: flip, onRate: (r) => void rate(r) });
  useEffect(() => stopSpeaking, []);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const openDeck = (next: number | 'due') => {
    setWeek(next);
    setIndex(0);
    setFlipped(false);
    setTally({ again: 0, hard: 0, good: 0, easy: 0 });
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <select
          className={selectClass}
          aria-label="Chọn bộ thẻ"
          value={String(week)}
          onChange={(e) => openDeck(e.target.value === 'due' ? 'due' : Number(e.target.value))}
        >
          <option value="due">Đến hạn hôm nay</option>
          {units.map((u) => (
            <option key={u} value={u}>
              {unitLabel(weeks, u)}
            </option>
          ))}
        </select>
        <p className="text-sm text-ink-soft tabular-nums">
          Đã thuộc {learned}/{vocab[program].length} từ
        </p>
      </div>

      {card ? (
        <>
          <div className="mb-3 flex items-center gap-3">
            <ProgressBar value={percent(index, deck.length)} label="Số thẻ đã ôn" />
            <span className="shrink-0 text-sm font-medium text-ink-soft tabular-nums">
              {index + 1}/{deck.length}
            </span>
          </div>
          <div className="relative">
            <div key={card.id} className="flip-scene animate-rise">
              <button
                type="button"
                className={`flip-card relative grid h-64 w-full sm:h-72 ${flipped ? 'is-flipped' : ''}`}
                onClick={flip}
              >
                <span
                  className="flip-face absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] bg-surface p-6 shadow-lift ring-1 ring-line"
                  aria-hidden={flipped}
                >
                  <span
                    lang={VOICE[program]}
                    className="text-3xl font-semibold text-balance text-ink sm:text-4xl"
                  >
                    {card.word}
                  </span>
                  <span className="text-ink-soft">{card.ipa}</span>
                  <span className="text-sm text-ink-muted">{WORD_CLASS[card.pos] ?? card.pos}</span>
                </span>
                <span
                  className="flip-face flip-back absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] bg-brand-soft p-6 shadow-lift ring-1 ring-brand/20"
                  aria-hidden={!flipped}
                >
                  <span className="text-2xl font-semibold text-balance text-brand-ink">
                    {card.meaning_vi}
                  </span>
                  <span lang={VOICE[program]} className="text-base text-balance text-ink">
                    {card.example}
                  </span>
                  <span lang={VOICE[program]} className="text-sm text-ink-soft">
                    {card.word}
                  </span>
                </span>
              </button>
            </div>
            {speechSupported && (
              <button
                type="button"
                onClick={() => speak(card.word, VOICE[program], 0.85)}
                aria-label={`Nghe phát âm "${card.word}"`}
                title="Nghe phát âm"
                className={`absolute top-3 right-3 bg-surface/70 !text-brand-ink ${iconButtonClass}`}
              >
                <IconVolume size={20} />
              </button>
            )}
          </div>
          {/* Read out when the card turns; the button's own text changes without a word. */}
          <p className="sr-only" aria-live="polite">
            {flipped ? `${card.meaning_vi}. ${card.example}` : ''}
          </p>

          {/* Both steps take the same room, so nothing moves under the thumb. */}
          <div className="mt-4 h-16">
            {flipped ? (
              <div
                role="group"
                aria-label="Bạn nhớ từ này đến đâu?"
                className="grid h-full grid-cols-4 gap-2"
              >
                {RATINGS.map((b) => (
                  <button
                    key={b.rating}
                    type="button"
                    onClick={() => void rate(b.rating)}
                    className={`flex flex-col items-center justify-center rounded-2xl ring-1 transition hover:brightness-95 active:scale-95 ${b.tone}`}
                  >
                    <span className="font-semibold">{b.label}</span>
                    <span className="text-xs">
                      {wait(review(states.get(card.id) ?? newCard(today), b.rating, today).interval_days)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <Button size="lg" className="h-full w-full" onClick={flip}>
                Lật thẻ
              </Button>
            )}
          </div>
          <p className="mt-3 text-center text-xs text-ink-muted">
            {flipped ? 'Số ngày dưới mỗi nút là lúc thẻ này quay lại.' : 'Nhớ lại nghĩa trước rồi hãy lật.'}
            <span className="pointer-coarse:hidden">
              {flipped ? ' Có thể bấm phím 1 đến 4.' : ' Có thể bấm phím cách.'}
            </span>
          </p>
        </>
      ) : index > 0 ? (
        <EmptyState
          title={`Đã ôn ${index} thẻ`}
          mood="cheer"
          action={
            week === 'due' && !preview ? (
              <Link to={`/c/${program}/hom-nay`} className={buttonClass('primary')}>
                Về trang Hôm nay
              </Link>
            ) : (
              <Button onClick={() => openDeck('due')}>Ôn thẻ đến hạn</Button>
            )
          }
        >
          {RATINGS.filter((r) => tally[r.rating] > 0)
            .map((r) => `${r.label} ${tally[r.rating]}`)
            .join(', ')}
          . Thẻ khó sẽ quay lại sớm hơn thẻ dễ.
        </EmptyState>
      ) : (
        <EmptyState title="Hôm nay không có thẻ nào đến hạn" mood="cheer">
          Muốn học thêm thì chọn một tuần ở trên để xem lại cả bộ thẻ.
        </EmptyState>
      )}
    </div>
  );
}

/** Space turns the card, 1 to 4 rates it. */
function useCardKeys(options: {
  flipped: boolean;
  enabled: boolean;
  onFlip(): void;
  onRate(rating: Rating): void;
}) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { enabled, flipped, onFlip, onRate } = latest.current;
      if (!enabled || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : document.body;
      if (target.closest('select, input, dialog')) return;
      if (e.key === ' ' && !target.closest('button, a')) {
        e.preventDefault();
        onFlip();
      }
      const rating = RATINGS[Number(e.key) - 1]?.rating;
      if (flipped && rating && e.key !== ' ') onRate(rating);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
