import { useEffect, useRef, type RefObject } from 'react';

/**
 * Moves focus to an element once `when` turns true, unless something else has it.
 * For answers that take the place of the button that asked for them: without this,
 * focus would fall back to the top of the page. The element needs `tabIndex={-1}`.
 */
export function useFocusWhen<T extends HTMLElement>(when: boolean): RefObject<T | null> {
  const ref = useRef<T>(null);
  const before = useRef(when);
  useEffect(() => {
    if (when && !before.current && document.activeElement === document.body) {
      ref.current?.focus({ preventScroll: true });
    }
    before.current = when;
  }, [when]);
  return ref;
}
