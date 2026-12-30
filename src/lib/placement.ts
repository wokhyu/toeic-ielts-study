import type { PlacementQuestion, Scoring, TestedProgram, Track } from '../content/schema.ts';

export type Answers = Record<string, string | undefined>;

export function countCorrect(questions: PlacementQuestion[], answers: Answers): number {
  return questions.reduce((n, q) => (answers[q.id] === q.answer ? n + 1 : n), 0);
}

export function trackFromCorrect(scoring: Scoring, program: TestedProgram, correct: number): Track {
  const hit = scoring[program].thresholds.find((t) => correct >= t.min && correct <= t.max);
  if (!hit) throw new Error(`No ${program} threshold covers ${correct} correct answers`);
  return hit.track;
}

/** Real exam score (TOEIC 10-990 or IELTS band 0-9) to a track. */
export function trackFromRealScore(scoring: Scoring, program: TestedProgram, score: number): Track {
  const ranges = scoring[program].real_score;
  const hit = ranges.find((r) => score >= r.min && score <= r.max);
  if (hit) return hit.track;
  // IELTS bands between ranges (e.g. 4.25) fall back to the lower track.
  const below = [...ranges].reverse().find((r) => score > r.max);
  return below?.track ?? ranges[0].track;
}

const ORDER: Track[] = ['A', 'B', 'C'];

/**
 * IELTS: if the learner rates both Writing and Speaking below the track from the
 * objective sections, place them one track lower (see scoring.json note).
 */
export function adjustForProductive(objective: Track, writing: Track, speaking: Track): Track {
  const o = ORDER.indexOf(objective);
  if (ORDER.indexOf(writing) < o && ORDER.indexOf(speaking) < o) return ORDER[o - 1];
  return objective;
}

export function isValidRealScore(program: TestedProgram, score: number): boolean {
  if (!Number.isFinite(score)) return false;
  if (program === 'toeic') return score >= 10 && score <= 990 && score % 5 === 0;
  return score >= 0 && score <= 9 && (score * 2) % 1 === 0;
}

/** An unfinished placement test, kept in this browser. */
export interface PlacementDraft {
  answers: Answers;
  writing: Track | '';
  speaking: Track | '';
  essay: string;
}

const draftKey = (program: TestedProgram) => `placement:${program}`;
const EMPTY_DRAFT: PlacementDraft = { answers: {}, writing: '', speaking: '', essay: '' };

export function readPlacementDraft(program: TestedProgram): PlacementDraft {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(program)) ?? 'null') as PlacementDraft | null;
    return { ...EMPTY_DRAFT, ...saved };
  } catch {
    return EMPTY_DRAFT; // Storage blocked or unreadable: start afresh.
  }
}

export function savePlacementDraft(program: TestedProgram, draft: PlacementDraft) {
  try {
    localStorage.setItem(draftKey(program), JSON.stringify(draft));
  } catch {
    // Storage blocked: the test still works, it just cannot be resumed.
  }
}

export function clearPlacementDraft(program: TestedProgram) {
  try {
    localStorage.removeItem(draftKey(program));
  } catch {
    // Nothing was stored.
  }
}
