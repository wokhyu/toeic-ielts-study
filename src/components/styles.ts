/** Class builders shared by components and pages. */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'soft' | 'accent';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-on-solid shadow-soft hover:bg-brand-strong disabled:bg-brand/40 disabled:shadow-none',
  secondary:
    'bg-surface text-ink ring-1 ring-line-strong hover:bg-subtle disabled:text-ink-faint disabled:hover:bg-surface',
  danger: 'bg-bad text-on-solid hover:bg-bad-strong disabled:bg-bad/40',
  ghost: 'text-ink-soft hover:bg-muted hover:text-ink disabled:text-ink-faint disabled:hover:bg-transparent',
  soft: 'bg-brand-soft text-brand-ink hover:bg-brand/20 disabled:opacity-50',
  accent: 'bg-accent-ink text-on-solid shadow-soft hover:bg-accent-ink/90 disabled:bg-accent-ink/40',
};

/** On touch screens every button is at least 44px high. */
const SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-9 rounded-lg px-3 py-1.5 text-sm pointer-coarse:min-h-11',
  md: 'min-h-10 rounded-xl px-4 py-2 text-sm pointer-coarse:min-h-11',
  lg: 'min-h-12 rounded-2xl px-6 py-3 text-base',
};

/** Shared look for router links that should read as buttons. */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className = '') {
  return `inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100 ${SIZES[size]} ${VARIANTS[variant]} ${className}`;
}

/** Round icon-only button; always give it an aria-label. */
export const iconButtonClass =
  'grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-muted hover:text-ink disabled:cursor-not-allowed disabled:text-ink-faint disabled:hover:bg-transparent pointer-coarse:h-11 pointer-coarse:w-11';

/** Tabs of a section on wide screens: an underline marks the open page (for NavLink className). */
export const tabClass = ({ isActive }: { isActive: boolean }) =>
  `relative inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-3 text-sm font-medium transition after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:rounded-t-full ${
    isActive ? 'text-brand-ink after:bg-brand' : 'text-ink-soft hover:text-ink hover:after:bg-line-strong'
  }`;

/** Tabs inside a page: one segmented control, so they never look like the section's own tabs. */
export const segmentClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-medium transition sm:px-3 pointer-coarse:min-h-10 ${
    isActive ? 'bg-thumb text-ink shadow-soft' : 'text-ink-soft hover:text-ink'
  }`;
