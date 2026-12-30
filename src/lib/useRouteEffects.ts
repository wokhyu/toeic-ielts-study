import { useEffect, useRef, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { documentTitle } from './routes.ts';

/** How long to keep trying to scroll back while a page's data is still loading. */
const RESTORE_MS = 1500;

/**
 * What a full page load does and a client-side route change does not: a title for
 * the tab, the top of the page (or, going back, the place it was left at), and
 * focus on the new page so keyboard and screen reader users start there.
 */
export function useRouteEffects(main: RefObject<HTMLElement | null>) {
  const { pathname, key } = useLocation();
  const type = useNavigationType();
  const shown = useRef(pathname);
  const positions = useRef(new Map<string, number>());

  useEffect(() => {
    document.title = documentTitle(pathname);
  }, [pathname]);

  // Remember where each visited page was scrolled to.
  useEffect(() => {
    const store = positions.current;
    const save = () => store.set(key, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [key]);

  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    const active = document.activeElement;
    if (!active || active === document.body || !main.current?.contains(active)) {
      main.current?.focus({ preventScroll: true });
    }
    if (type !== 'POP') {
      window.scrollTo(0, 0);
      return;
    }
    const target = positions.current.get(key) ?? 0;
    const until = performance.now() + RESTORE_MS;
    let frame = 0;
    const settle = () => {
      const reachable = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.min(target, reachable));
      if (reachable < target && performance.now() < until) frame = requestAnimationFrame(settle);
    };
    settle();
    const stop = () => cancelAnimationFrame(frame);
    const events = ['wheel', 'touchstart', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => {
      stop();
      events.forEach((e) => window.removeEventListener(e, stop));
    };
  }, [pathname, key, type, main]);
}
