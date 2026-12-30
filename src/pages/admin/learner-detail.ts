import { db } from '../../lib/supabase.ts';
import type { AdminUserRow, FlashcardReview, MockScore, PlacementResult } from '../../lib/types.ts';
import { unwrap } from '../../lib/useAsync.ts';

/** Everything the admin sees about one account, apart from what LearnerInsights loads per course. */
export interface LearnerDetail {
  user: AdminUserRow;
  tasks: { course_id: string; task_id: string; completed_at: string }[];
  placements: PlacementResult[];
  mocks: MockScore[];
  cards: FlashcardReview[];
  /** The on-tap-11 question bank. */
  ot: {
    seen: number;
    correct: number;
    lastSeen: string | null;
    bySubject: { name: string; seen: number; correct: number }[];
    attempts: { id: number; submitted_at: string; score: number; max_score: number }[];
  };
}

interface QuestionStat {
  question_id: number;
  correct: number;
  last_seen_at: string | null;
}

/** Answered on-tap-11 questions grouped by subject: question, topic, chapter, subject. */
async function bankProgress(stats: QuestionStat[]): Promise<Omit<LearnerDetail['ot'], 'attempts'>> {
  if (stats.length === 0) return { seen: 0, correct: 0, lastSeen: null, bySubject: [] };
  const [qs, topics, chapters, subjects] = await Promise.all([
    db()
      .from('ot_questions')
      .select('id, topic_id')
      .in(
        'id',
        stats.map((s) => s.question_id),
      )
      .eq('course_id', 'on-tap-11'),
    db().from('ot_topics').select('id, chapter_id'),
    db().from('ot_chapters').select('id, subject_id'),
    db().from('ot_subjects').select('id, name'),
  ]);
  const topicOf = new Map((unwrap(qs) as { id: number; topic_id: number }[]).map((q) => [q.id, q.topic_id]));
  const chapterOf = new Map(
    (unwrap(topics) as { id: number; chapter_id: number }[]).map((t) => [t.id, t.chapter_id]),
  );
  const subjectOf = new Map(
    (unwrap(chapters) as { id: number; subject_id: number }[]).map((c) => [c.id, c.subject_id]),
  );
  const subjectName = new Map(
    (unwrap(subjects) as { id: number; name: string }[]).map((s) => [s.id, s.name]),
  );

  // The statistics cover every question bank; keep the questions of this course.
  const own = stats.filter((s) => topicOf.has(s.question_id));
  const bySubject = new Map<string, { name: string; seen: number; correct: number }>();
  for (const s of own) {
    const chapter = chapterOf.get(topicOf.get(s.question_id) ?? -1) ?? -1;
    const name = subjectName.get(subjectOf.get(chapter) ?? -1) ?? 'Khác';
    const row = bySubject.get(name) ?? { name, seen: 0, correct: 0 };
    row.seen += 1;
    if (s.correct > 0) row.correct += 1;
    bySubject.set(name, row);
  }
  return {
    seen: own.length,
    correct: own.filter((s) => s.correct > 0).length,
    lastSeen:
      own
        .map((s) => s.last_seen_at)
        .filter((at): at is string => at !== null)
        .sort()
        .pop() ?? null,
    bySubject: [...bySubject.values()],
  };
}

export async function loadLearner(userId: string): Promise<LearnerDetail> {
  const users = unwrap(await db().rpc('admin_list_users')) as AdminUserRow[];
  const user = users.find((u) => u.id === userId);
  if (!user) throw new Error('Không tìm thấy tài khoản này.');

  const [tasks, placements, mocks, cards, stats, attempts] = await Promise.all([
    db().from('task_progress').select('course_id, task_id, completed_at').eq('user_id', userId),
    db().from('placement_results').select('*').eq('user_id', userId).order('taken_at', { ascending: false }),
    db().from('mock_scores').select('*').eq('user_id', userId).order('taken_at', { ascending: false }),
    db().from('flashcard_reviews').select('*').eq('user_id', userId),
    db().from('ot_question_stats').select('question_id, correct, last_seen_at').eq('user_id', userId),
    db()
      .from('ot_attempts')
      .select('id, submitted_at, score, max_score')
      .eq('user_id', userId)
      .eq('course_id', 'on-tap-11')
      .not('submitted_at', 'is', null)
      .order('submitted_at', { ascending: false })
      .limit(20),
  ]);

  return {
    user,
    tasks: unwrap(tasks) as LearnerDetail['tasks'],
    placements: unwrap(placements) as PlacementResult[],
    mocks: unwrap(mocks) as MockScore[],
    cards: unwrap(cards) as FlashcardReview[],
    ot: {
      ...(await bankProgress(unwrap(stats) as QuestionStat[])),
      attempts: unwrap(attempts) as LearnerDetail['ot']['attempts'],
    },
  };
}
