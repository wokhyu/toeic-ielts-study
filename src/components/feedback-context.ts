import { createContext, useContext, type ReactNode } from 'react';

export interface ToastOptions {
  tone?: 'ok' | 'error';
  /** One button in the message, e.g. "Hoàn tác". */
  action?: { label: string; onClick(): void };
}

export interface ConfirmOptions {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Red confirm button, for actions that lose something. */
  danger?: boolean;
}

export interface Feedback {
  /** A short message that goes away by itself and never takes focus. */
  toast(message: string, options?: ToastOptions): void;
  /** Asks before an action that cannot be taken back. Resolves to false when dismissed. */
  confirm(options: ConfirmOptions): Promise<boolean>;
}

export const FeedbackContext = createContext<Feedback | null>(null);

export function useFeedback(): Feedback {
  const value = useContext(FeedbackContext);
  if (!value) throw new Error('useFeedback must be used inside <FeedbackProvider>');
  return value;
}
