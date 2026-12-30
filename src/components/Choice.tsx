import type { ReactNode } from 'react';
import { IconCheck, IconX } from './icons.tsx';

/** 'open' while answering; the other three once the answer is known. */
export type ChoiceTone = 'open' | 'right' | 'wrong' | 'other';

const BOX: Record<Exclude<ChoiceTone, 'open'>, string> = {
  right: 'animate-pop bg-ok-soft ring-2 ring-ok',
  wrong: 'bg-bad-soft ring-2 ring-bad',
  other: 'text-ink-soft ring-1 ring-line',
};
const LETTER: Record<Exclude<ChoiceTone, 'open'>, string> = {
  right: 'bg-ok text-on-solid',
  wrong: 'bg-bad text-on-solid',
  other: 'bg-muted text-ink-soft',
};

/** Focus sits on a hidden radio button; the visible option around it shows the ring. */
export const choiceRing =
  'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand';

/** One answer of a multiple-choice question: a radio button as large as its row. */
export function Choice({
  name,
  label,
  picked,
  onPick,
  disabled = false,
  tone = 'open',
  children,
}: {
  /** Shared by the options of one question. */
  name: string;
  label: string;
  picked: boolean;
  onPick(): void;
  disabled?: boolean;
  tone?: ChoiceTone;
  children?: ReactNode;
}) {
  const box =
    tone !== 'open'
      ? BOX[tone]
      : picked
        ? 'bg-brand-soft ring-2 ring-brand'
        : `bg-surface ring-1 ring-line-strong ${disabled ? '' : 'cursor-pointer hover:bg-subtle hover:ring-field'}`;
  const letter =
    tone !== 'open' ? LETTER[tone] : picked ? 'bg-brand text-on-solid' : 'bg-muted text-ink-soft';
  return (
    <label
      className={`relative flex min-h-12 items-start gap-3 rounded-xl p-3 text-sm transition ${choiceRing} ${box}`}
    >
      <input
        type="radio"
        name={name}
        className="absolute inset-0 cursor-[inherit] opacity-0"
        checked={picked}
        disabled={disabled}
        onChange={onPick}
      />
      <span
        className={`grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1 text-xs font-semibold ${letter}`}
      >
        {label}
      </span>
      {children && <span className="min-w-0 flex-1 pt-0.5">{children}</span>}
      {/* The letter stays: explanations say "(A)", and some listening options have no text at all. */}
      {(tone === 'right' || tone === 'wrong') && (
        <span
          className={`ml-auto flex h-6 shrink-0 items-center ${tone === 'right' ? 'text-ok' : 'text-bad'}`}
        >
          {tone === 'right' ? <IconCheck size={18} strokeWidth={3} /> : <IconX size={18} strokeWidth={3} />}
          <span className="sr-only">{tone === 'right' ? ' (đáp án đúng)' : ' (bạn chọn)'}</span>
        </span>
      )}
    </label>
  );
}
