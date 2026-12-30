import { useEffect, useRef, type ReactNode } from 'react';
import { segmentClass } from './styles.ts';

/** Two to five choices for what a page shows, all visible at once where there is room. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange(value: T): void;
  options: { value: T; label: ReactNode }[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  // On a narrow screen the row scrolls sideways: bring the chosen one into view, and only that row.
  useEffect(() => {
    const row = ref.current;
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chosen) return;
    const center = () => {
      row.scrollLeft = chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2;
    };
    center();
    if (typeof ResizeObserver === 'undefined') return;
    // Again when the label grows, e.g. once its count has loaded.
    const size = new ResizeObserver(center);
    size.observe(chosen);
    return () => size.disconnect();
  }, [value]);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className="scroll-fade flex w-full gap-1 overflow-x-auto rounded-xl bg-muted p-1 sm:w-fit"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={segmentClass({ isActive: o.value === value })}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
