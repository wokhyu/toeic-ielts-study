import { describe, expect, it } from 'vitest';
import { groupByStimulus, hasAnswer, idsFrom, keyText, nextRound, type Stimulus } from './bank.ts';
import { parseScript, pickVoices } from './speech.ts';

const stim = (id: number): Stimulus => ({ id, kind: 'audio', title: '', html: '', audio_script: 'Man: Hi' });

describe('groupByStimulus', () => {
  it('keeps questions of one recording together and numbers them in order', () => {
    const qs = [
      { id: 1, stimulus_id: null, stimulus: undefined },
      { id: 2, stimulus_id: 7, stimulus: stim(7) },
      { id: 3, stimulus_id: 7, stimulus: stim(7) },
      { id: 4, stimulus_id: 8, stimulus: stim(8) },
      { id: 5, stimulus_id: null, stimulus: undefined },
    ];
    const groups = groupByStimulus(qs);
    expect(groups.map((g) => [g.stimulus?.id ?? null, g.items.map((i) => i.index)])).toEqual([
      [null, [1]],
      [7, [2, 3]],
      [8, [4]],
      [null, [5]],
    ]);
  });
});

describe('idsFrom', () => {
  it('reads the plain array PostgREST sends for "returns setof int"', () => {
    expect(idsFrom([3, 1, 2], 'ot_practice_questions')).toEqual([3, 1, 2]);
  });

  it('also reads rows keyed by the function name', () => {
    expect(idsFrom([{ ot_due_questions: 7 }, { ot_due_questions: 8 }], 'ot_due_questions')).toEqual([7, 8]);
    expect(idsFrom([], 'ot_due_questions')).toEqual([]);
  });
});

describe('answers', () => {
  it('needs a non-empty response except for essays', () => {
    expect(hasAnswer({ type: 'mcq' }, null)).toBe(false);
    expect(hasAnswer({ type: 'short' }, '  ')).toBe(false);
    expect(hasAnswer({ type: 'short' }, 'Harris')).toBe(true);
    expect(hasAnswer({ type: 'truefalse' }, { a: true })).toBe(true);
    expect(hasAnswer({ type: 'essay' }, null)).toBe(true);
  });

  it('shows every accepted short answer', () => {
    expect(keyText(['15 May', 'May 15'])).toBe('15 May / May 15');
    expect(keyText('B')).toBe('B');
    expect(keyText({ a: true })).toBeNull();
  });
});

describe('listening scripts', () => {
  it('splits a script into speakers', () => {
    expect(parseScript('Man: Is it ready?\nWoman: Not yet.\nIt should be done by noon.')).toEqual([
      { speaker: 'Man', text: 'Is it ready?' },
      { speaker: 'Woman', text: 'Not yet.' },
      { speaker: 'Woman', text: 'It should be done by noon.' },
    ]);
    expect(parseScript('Welcome to the museum tour.')).toEqual([
      { speaker: null, text: 'Welcome to the museum tour.' },
    ]);
  });

  it('gives men and women different voices of the right language', () => {
    const voices = [
      { name: 'Microsoft David - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Zira - English (United States)', lang: 'en-US' },
      { name: 'Google UK English Female', lang: 'en-GB' },
    ];
    const us = pickVoices(['Man', 'Woman', 'Man'], voices, 'en-US');
    expect(us.get('Man')?.name).toMatch(/David/);
    expect(us.get('Woman')?.name).toMatch(/Zira/);
    const uk = pickVoices(['Woman'], voices, 'en-GB');
    expect(uk.get('Woman')?.lang).toBe('en-GB');
    const narrator = pickVoices([null], voices, 'en-AU');
    expect(narrator.get(null)?.lang.startsWith('en')).toBe(true);
  });
});

describe('nextRound', () => {
  /** A topic whose list puts the least practised first, as the database does. */
  const topic = (size: number) => {
    const seen = new Map(Array.from({ length: size }, (_, i) => [i + 1, 0]));
    const list = async (offset: number) =>
      [...seen]
        .sort((a, b) => a[1] - b[1] || a[0] - b[0])
        .map(([id]) => id)
        .slice(offset, offset + 50);
    return { list, answer: (ids: number[]) => ids.forEach((id) => seen.set(id, seen.get(id)! + 1)) };
  };

  it('goes on with the next questions after a round is answered', async () => {
    const { list, answer } = topic(45);
    const first = await nextRound(list, new Set(), 20);
    expect(first.ids).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(first.left).toBe(25);
    answer(first.ids);

    const second = await nextRound(list, new Set(first.ids), 20);
    expect(second.ids).toEqual(Array.from({ length: 20 }, (_, i) => i + 21));
    expect(second.left).toBe(5);
    answer(second.ids);

    const last = await nextRound(list, new Set([...first.ids, ...second.ids]), 20);
    expect(last).toEqual({ ids: [41, 42, 43, 44, 45], left: 0 });
  });

  it('looks past skipped questions, which stay at the front of the list', async () => {
    const { list } = topic(120);
    const skipped = new Set(Array.from({ length: 60 }, (_, i) => i + 1));
    const round = await nextRound(list, skipped, 20);
    expect(round.ids[0]).toBe(61);
    expect(round.ids).toHaveLength(20);
    expect(round.left).toBeGreaterThanOrEqual(20);
  });
});
