import { useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Mascot, type Mood } from './art/Mascot.tsx';
import { IconAlert, IconEye, IconEyeOff, IconInfo, IconRepeat } from './icons.tsx';
import { buttonClass, type ButtonSize, type ButtonVariant } from './styles.ts';

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

type CardVariant = 'plain' | 'soft' | 'hero';
const CARD: Record<CardVariant, string> = {
  plain: 'bg-surface shadow-soft ring-1 ring-line',
  soft: 'bg-subtle ring-1 ring-line',
  hero: 'bg-brand-soft ring-1 ring-brand/15',
};

export function Card({
  children,
  className = '',
  variant = 'plain',
}: {
  children: ReactNode;
  className?: string;
  variant?: CardVariant;
}) {
  return (
    <div className={`rounded-[var(--radius-card)] p-4 sm:p-5 ${CARD[variant]} ${className}`}>{children}</div>
  );
}

const BADGE = {
  gray: 'bg-muted text-ink-soft',
  green: 'bg-ok-soft text-ok-ink',
  yellow: 'bg-warn-soft text-warn-ink',
  red: 'bg-bad-soft text-bad-ink',
  blue: 'bg-brand-soft text-brand-ink',
  coral: 'bg-accent-soft text-accent-ink',
  lilac: 'bg-lilac-soft text-ink',
} as const;
export type BadgeColor = keyof typeof BADGE;

export function Badge({ children, color = 'gray' }: { children: ReactNode; color?: BadgeColor }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${BADGE[color]}`}
    >
      {children}
    </span>
  );
}

/** Grey placeholder blocks shown while content loads. */
export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-muted ${className}`} aria-hidden="true" />;
}

/** Stands in for a page while its code or its data loads, so the layout does not jump. */
export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" className="animate-late space-y-3">
      <span className="sr-only">Đang tải…</span>
      <Skeleton className="h-36 rounded-[var(--radius-card)]" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 rounded-2xl" />
      ))}
    </div>
  );
}

/** What went wrong, next to a way out of it when there is one. */
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-bad-soft p-3 text-sm text-bad-ink ring-1 ring-bad/25"
      role="alert"
    >
      <IconAlert className="shrink-0" />
      <span className="min-w-0 flex-1 basis-48">{message}</span>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <IconRepeat size={16} /> Thử lại
        </Button>
      )}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl bg-warn-soft p-3 text-sm text-warn-ink ring-1 ring-warn/25">{children}</div>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <div
      className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label ?? `${Math.round(v)}%`}
    >
      <div
        className="h-full rounded-full bg-brand transition-[width] duration-500"
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

/** A circular progress meter with the value in the middle. */
export function ProgressRing({
  value,
  size = 64,
  stroke = 7,
  label,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label: string;
  children?: ReactNode;
}) {
  const v = Math.min(100, Math.max(0, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      className="relative inline-grid place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${Math.round(v)}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          className="stroke-brand transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute text-sm font-semibold text-ink">{children ?? `${Math.round(v)}%`}</span>
    </div>
  );
}

/** One headline number with a label, an optional icon and a short note. */
export function StatTile({
  label,
  value,
  icon,
  note,
  tone = 'brand',
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  note?: ReactNode;
  tone?: 'brand' | 'accent' | 'butter' | 'lilac' | 'mint';
}) {
  const TONE = {
    brand: 'bg-brand-soft text-brand-ink',
    accent: 'bg-accent-soft text-accent-ink',
    butter: 'bg-butter-soft text-warn-ink',
    lilac: 'bg-lilac-soft text-ink',
    mint: 'bg-mint-soft text-ok-ink',
  };
  return (
    <div className="relative flex items-center gap-3 rounded-2xl bg-surface p-3.5 shadow-soft ring-1 ring-line">
      {icon && (
        // In the corner on phones, where the text needs the full width.
        <span
          className={`grid shrink-0 place-items-center rounded-xl max-sm:absolute max-sm:top-2.5 max-sm:right-2.5 max-sm:h-8 max-sm:w-8 max-sm:rounded-lg sm:h-10 sm:w-10 ${TONE[tone]}`}
        >
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <p className={`text-xs text-ink-muted ${icon ? 'max-sm:pr-7' : ''}`}>{label}</p>
        <p className="text-xl font-semibold text-ink">{value}</p>
        {note && <p className="text-xs text-ink-muted">{note}</p>}
      </div>
    </div>
  );
}

/** Friendly placeholder for lists with nothing in them yet. */
export function EmptyState({
  title,
  children,
  action,
  mood = 'sleepy',
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  mood?: Mood;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[var(--radius-card)] bg-surface px-6 py-10 text-center shadow-soft ring-1 ring-line">
      <Mascot mood={mood} size={84} decorative />
      <p className="mt-1 font-semibold text-ink">{title}</p>
      {children && <div className="max-w-md text-sm text-ink-soft">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** A small "i" button that explains a term in plain words. */
export function InfoHint({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  // Near the edge of a phone screen, slide the bubble back inside it.
  const keepInView = (el: HTMLElement | null) => {
    if (!el) return;
    const { left, right } = el.getBoundingClientRect();
    const margin = 12;
    const shift = left < margin ? margin - left : Math.min(0, window.innerWidth - margin - right);
    el.style.marginLeft = `${shift}px`;
  };
  return (
    <span className="relative inline-flex align-middle">
      <button
        type="button"
        className="-m-1.5 rounded-full p-2 text-ink-muted hover:text-brand-ink"
        aria-label={`Giải thích: ${label}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      >
        <IconInfo size={16} />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          ref={keepInView}
          className="absolute top-7 left-1/2 z-20 w-64 -translate-x-1/2 animate-rise rounded-xl bg-ink p-3 text-left text-xs leading-relaxed font-normal whitespace-normal text-on-solid shadow-lift"
        >
          {children}
        </span>
      )}
    </span>
  );
}

/** 16px on phones: below that, iOS zooms the page when the field gets focus. */
export const inputClass =
  'min-h-10 w-full rounded-xl border border-field bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:bg-subtle sm:text-sm pointer-coarse:min-h-11';

export const selectClass =
  'min-h-9 rounded-lg border border-field bg-surface px-2.5 py-1.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 sm:text-sm pointer-coarse:min-h-11';

/** Native checkboxes and radios, large enough to hit. */
export const checkClass = 'h-5 w-5 shrink-0 accent-brand';

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
    </label>
  );
}

/** A password field whose text can be shown, so typing on a phone does not need a second try. */
export function PasswordField({
  label,
  hint,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id' | 'className'> & {
  label: string;
  hint?: string;
}) {
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <div className="text-sm">
      <label htmlFor={id} className="mb-1 block font-medium text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          className={`${inputClass} pr-12`}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label="Hiện mật khẩu"
          aria-pressed={shown}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-ink-muted hover:text-ink"
        >
          {shown ? <IconEyeOff /> : <IconEye />}
        </button>
      </div>
      {hint && (
        <span id={`${id}-hint`} className="mt-1 block text-xs text-ink-muted">
          {hint}
        </span>
      )}
    </div>
  );
}
