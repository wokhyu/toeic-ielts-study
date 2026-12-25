import frenchBookList from '../../content/books/french.json';
import ieltsTest from '../../content/placement/ielts.json';
import ieltsProductive from '../../content/placement/ielts-productive.json';
import scoringJson from '../../content/placement/scoring.json';
import toeicTest from '../../content/placement/toeic.json';
import ieltsSpeaking from '../../content/prompts/ielts-speaking.json';
import ieltsWriting from '../../content/prompts/ielts-writing.json';
import frenchVocab from '../../content/vocab/french.json';
import ieltsVocab from '../../content/vocab/ielts.json';
import toeicVocab from '../../content/vocab/toeic.json';
import type {
  Book,
  PlacementQuestion,
  ProductiveTest,
  Program,
  Scoring,
  SpeakingSet,
  TestedProgram,
  Track,
  VocabCard,
  Week,
  WritingPrompt,
} from './schema.ts';

// Content is validated by `npm run validate:content` in CI, so it is only cast here.
const weekFiles = import.meta.glob<Week>('../../content/roadmap/*/week-*.json', { eager: true, import: 'default' });

function weeksOf(program: Program): Week[] {
  return Object.entries(weekFiles)
    .filter(([path]) => path.includes(`/roadmap/${program}/`))
    .map(([, week]) => week)
    .sort((a, b) => a.week - b.week);
}

export const roadmaps: Record<Program, Week[]> = {
  toeic: weeksOf('toeic'),
  ielts: weeksOf('ielts'),
  french: weeksOf('french'),
};

export const placementTests: Record<TestedProgram, PlacementQuestion[]> = {
  toeic: toeicTest as PlacementQuestion[],
  ielts: ieltsTest as PlacementQuestion[],
};

export const productiveTest = ieltsProductive as ProductiveTest;
export const scoring = scoringJson as Scoring;

export const vocab: Record<Program, VocabCard[]> = {
  toeic: toeicVocab as VocabCard[],
  ielts: ieltsVocab as VocabCard[],
  french: frenchVocab as VocabCard[],
};

/** Books the French roadmap refers to, main coursebook first. */
export const frenchBooks = frenchBookList as Book[];

/** IELTS Writing prompts and Speaking sets, by week (content/prompts/). */
export const writingPrompts = ieltsWriting as WritingPrompt[];
export const speakingSets = ieltsSpeaking as SpeakingSet[];

/** The label and target score of a learner's track. French is one path from zero, stored as track A. */
export function trackInfo(program: Program, track: Track): { label: string; target: string } | undefined {
  if (program === 'french') return { label: 'Từ số 0', target: 'DELF A1' };
  return scoring[program].thresholds.find((t) => t.track === track);
}

export const PROGRAMS: Program[] = ['toeic', 'ielts', 'french'];

export function isProgram(course: string | undefined): course is Program {
  return PROGRAMS.some((p) => p === course);
}
