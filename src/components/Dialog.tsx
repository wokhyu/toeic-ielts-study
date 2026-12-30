import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { IconX } from './icons.tsx';
import { iconButtonClass } from './styles.ts';

/**
 * A modal on the native <dialog>: the browser traps focus, closes on Escape and
 * gives focus back to the button that opened it. On phones it is a sheet at the
 * bottom of the screen, within reach of the thumb.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  closeButton = true,
}: {
  open: boolean;
  onClose(): void;
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  /** Off for questions, where the first button to get focus should be the safe answer. */
  closeButton?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // The element stays in the page and only its content comes and goes: closing it
  // while mounted is what makes the browser hand focus back.
  useEffect(() => {
    const el = ref.current;
    if (!el || el.open === open) return;
    // Test DOMs have <dialog> without showModal and close; there it opens in place.
    if (open) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
    } else if (typeof el.close === 'function') el.close();
    else el.removeAttribute('open');
  }, [open]);

  // Taken out of the page while open, it would keep the focus with it: close it first.
  useLayoutEffect(() => {
    const el = ref.current;
    return () => {
      if (el?.open && typeof el.close === 'function') el.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // The dialog element itself is only hit on its backdrop; the panel covers the rest.
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none animate-sheet overflow-y-auto rounded-t-3xl bg-surface p-0 text-ink shadow-lift sm:m-auto sm:max-w-md sm:rounded-3xl"
    >
      {open && (
        <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h2 id={titleId} className="pt-1.5 text-lg font-semibold">
              {title}
            </h2>
            {closeButton && (
              <button
                type="button"
                onClick={onClose}
                className={`-mt-1 -mr-2 ${iconButtonClass}`}
                aria-label="Đóng"
              >
                <IconX size={20} />
              </button>
            )}
          </div>
          {children}
          {footer && (
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>
          )}
        </div>
      )}
    </dialog>
  );
}
