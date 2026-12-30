import { useEffect, useRef } from 'react';

/** Position of the option a key stands for: 1–9 by order, or the option's own letter. */
export function optionForKey(key: string, labels: string[]): number {
  if (/^[1-9]$/.test(key)) return Number(key) <= labels.length ? Number(key) - 1 : -1;
  return labels.findIndex((l) => l.toLowerCase() === key.toLowerCase());
}

/**
 * Practising without the mouse: 1–4 or A–D picks an option, Enter checks the
 * answer and then moves on. Keys typed into a field stay in the field.
 */
export function useAnswerKeys(options: { labels: string[]; onPick(label: string): void; onEnter(): void }) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : document.body;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Enter') {
        // These act on Enter by themselves.
        if (target.closest('button, a, summary, select, textarea')) return;
        e.preventDefault();
        latest.current.onEnter();
        return;
      }
      if (target.closest('select, textarea, input:not([type="radio"])')) return;
      const label = latest.current.labels[optionForKey(e.key, latest.current.labels)];
      if (label === undefined) return;
      e.preventDefault();
      latest.current.onPick(label);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
