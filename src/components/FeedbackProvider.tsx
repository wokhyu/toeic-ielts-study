import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Dialog } from './Dialog.tsx';
import {
  FeedbackContext,
  type ConfirmOptions,
  type Feedback,
  type ToastOptions,
} from './feedback-context.ts';
import { IconAlert, IconCheck, IconX } from './icons.tsx';
import { Button } from './ui.tsx';

interface Toast extends ToastOptions {
  id: number;
  message: string;
}

/** Long enough to read, and to reach the button when there is one. */
const SHOW_MS = 4000;
const SHOW_WITH_ACTION_MS = 7000;

/** Toast messages and the confirm dialog, for the whole site. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [asking, setAsking] = useState<ConfirmOptions | null>(null);
  const answer = useRef<(ok: boolean) => void>(() => {});
  const nextId = useRef(1);

  const show = useCallback((message: string, options: ToastOptions = {}) => {
    setToast({ id: nextId.current++, message, ...options });
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        answer.current(false); // a second question replaces an unanswered one
        answer.current = resolve;
        setAsking(options);
      }),
    [],
  );

  const settle = (ok: boolean) => {
    setAsking(null);
    answer.current(ok);
    answer.current = () => {};
  };

  const value = useMemo<Feedback>(() => ({ toast: show, confirm }), [show, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {/* Always in the page, so screen readers announce what appears in it. */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6"
      >
        {toast && <ToastCard key={toast.id} toast={toast} onClose={() => setToast(null)} />}
      </div>
      <Dialog
        open={asking !== null}
        onClose={() => settle(false)}
        title={asking?.title ?? ''}
        closeButton={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => settle(false)}>
              {asking?.cancelLabel ?? 'Để sau'}
            </Button>
            <Button variant={asking?.danger ? 'danger' : 'primary'} onClick={() => settle(true)}>
              {asking?.confirmLabel}
            </Button>
          </>
        }
      >
        {asking?.body && <div className="text-sm text-ink-soft">{asking.body}</div>}
      </Dialog>
    </FeedbackContext.Provider>
  );
}

function ToastCard({ toast, onClose }: { toast: Toast; onClose(): void }) {
  const [held, setHeld] = useState(false);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  // Reading with the pointer or keyboard on it keeps it open.
  useEffect(() => {
    if (held) return;
    const t = setTimeout(() => close.current(), toast.action ? SHOW_WITH_ACTION_MS : SHOW_MS);
    return () => clearTimeout(t);
  }, [held, toast]);

  const error = toast.tone === 'error';
  return (
    <div
      className="pointer-events-auto flex max-w-md animate-sheet items-center gap-3 rounded-2xl bg-ink py-2 pr-2 pl-4 text-sm text-canvas shadow-lift"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {error ? <IconAlert className="shrink-0" /> : <IconCheck className="shrink-0" strokeWidth={3} />}
      <span className="py-1.5">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          className="min-h-10 shrink-0 rounded-lg px-2 font-semibold underline underline-offset-4"
          onClick={() => {
            toast.action?.onClick();
            onClose();
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng thông báo"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full opacity-70 hover:opacity-100"
      >
        <IconX size={16} />
      </button>
    </div>
  );
}
