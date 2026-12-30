import { useCallback } from 'react';
import { roadmaps, vocab } from '../../content/index.ts';
import type { Program } from '../../content/schema.ts';
import type { Progress } from '../../features/progress/data.ts';
import { unitOf } from '../../lib/roadmap.ts';
import { dueCards } from '../../lib/srs.ts';
import { weakest } from '../../lib/stats.ts';
import { db } from '../../lib/supabase.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';

export interface TodaySummary {
  streak: number;
  /** Last day with any study, which tells whether today already counts. */
  lastDay: string | null;
  /** Vocabulary cards due today. */
  cards: number;
  /** Questions answered wrongly before and due again. */
  reviews: number;
  /** The weakest grammar point or Part over the last 30 days. */
  weak: { tag: string; n: number; correct: number } | undefined;
}

/** The streak, and what is worth doing besides the day's tasks. */
export function useTodaySummary(program: Program, currentWeek: number, today: string, enabled: boolean) {
  const load = useCallback(async (): Promise<TodaySummary | null> => {
    if (!enabled) return null;
    const [progress, cards] = await Promise.all([
      db().rpc('learner_progress', { p_course: program }),
      db().from('flashcard_reviews').select('card_id, due_date').eq('course_id', program),
    ]);
    const p = unwrap(progress) as Progress;
    const states = new Map(
      (unwrap(cards) as { card_id: string; due_date: string }[]).map((c) => [c.card_id, c]),
    );
    return {
      streak: p.streak.current_streak,
      lastDay: p.streak.last_day,
      cards: dueCards(vocab[program], states, unitOf(roadmaps[program], currentWeek), today).length,
      reviews: p.totals.due_reviews,
      weak: weakest(
        p.by_tag.map((t) => ({ tag: t.tag, n: t.n_30d, correct: t.correct_30d })),
        1,
      )[0],
    };
  }, [program, currentWeek, today, enabled]);
  return useAsync(load);
}
