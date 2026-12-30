import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconArrowLeft } from './icons.tsx';
import { iconButtonClass } from './styles.ts';

/** Top of a page where the learner works on one thing: the way back, its name, and how far along. */
export function FocusHeader({
  to,
  back,
  title,
  note,
  aside,
}: {
  to: string;
  /** Name of the page the arrow leads to. */
  back: string;
  title: ReactNode;
  note?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center gap-2 sm:gap-3">
      <Link
        to={to}
        aria-label={`Quay lại ${back}`}
        title={`Quay lại ${back}`}
        className={`-ml-2 ${iconButtonClass}`}
      >
        <IconArrowLeft size={20} />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="text-lg leading-snug font-semibold text-balance text-ink">{title}</h1>
        {note && <p className="text-sm text-ink-soft">{note}</p>}
      </div>
      {aside}
    </div>
  );
}
