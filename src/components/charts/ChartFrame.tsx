import { useEffect, useRef, type ReactElement } from 'react';
import { ResponsiveContainer } from 'recharts';

/**
 * Gives a Recharts chart its height and keeps it to one stop for the Tab key.
 *
 * Recharts draws into <g> layers through React portals. React listens for focus on
 * every portal, and Chromium puts SVG elements with such a listener in the Tab
 * order, so each layer would be a stop with no name.
 */
export function ChartFrame({ height = 256, children }: { height?: number; children: ReactElement }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const skipLayers = () => {
      for (const g of el.querySelectorAll('g[class^="recharts-zIndex-layer"]:not([tabindex])')) {
        g.setAttribute('tabindex', '-1');
      }
    };
    skipLayers();
    // Layers come and go, for example with the tooltip.
    const watch = new MutationObserver(skipLayers);
    watch.observe(el, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);

  return (
    <div ref={ref} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}
