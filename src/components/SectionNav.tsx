import { useEffect, useRef, useState, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { matchPath, NavLink, useLocation } from 'react-router-dom';
import { Dialog } from './Dialog.tsx';
import { IconMore } from './icons.tsx';
import { segmentClass, tabClass } from './styles.ts';

export interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  /** Only the exact path counts as open (for an index page). */
  end?: boolean;
}

/** Tabs of a course or of the admin area on wide screens. */
export function SectionTabs({ label, items }: { label: string; items: NavItem[] }) {
  return (
    <nav aria-label={label} className="hidden border-t border-line px-2 lg:flex">
      {items.map(({ to, label: text, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={tabClass}>
          <Icon size={16} /> {text}
        </NavLink>
      ))}
    </nav>
  );
}

/** A bar of five fits every phone; with more pages, the last place opens the rest. */
const BAR_SIZE = 5;

const barItem = (active: boolean) =>
  `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] font-medium transition ${
    active ? 'text-brand-ink' : 'text-ink-soft hover:text-ink'
  }`;
const barIcon = (active: boolean) =>
  `grid h-7 w-14 max-w-full place-items-center rounded-full transition ${active ? 'bg-brand-soft' : ''}`;

/** The same pages on phones and tablets: a bar at the bottom, in reach of the thumb. */
export function SectionBar({ label, items }: { label: string; items: NavItem[] }) {
  const { pathname } = useLocation();
  // Open only on the page it was opened from, so following a link closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const split = items.length > BAR_SIZE ? BAR_SIZE - 1 : items.length;
  const bar = items.slice(0, split);
  const rest = items.slice(split);
  const isOpen = (i: NavItem) => matchPath({ path: i.to, end: i.end ?? false }, pathname) !== null;
  const inRest = rest.find(isOpen);

  // In <body>, because an ancestor with a transform would pin "fixed" to itself.
  return createPortal(
    <>
      <nav
        aria-label={label}
        data-bottom-bar
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] text-ink backdrop-blur lg:hidden"
      >
        <div className="mx-auto flex max-w-xl">
          {bar.map(({ to, label: text, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => barItem(isActive)}>
              {({ isActive }) => (
                <>
                  <span className={barIcon(isActive)}>
                    <Icon size={20} />
                  </span>
                  <span className="max-w-full truncate">{text}</span>
                </>
              )}
            </NavLink>
          ))}
          {rest.length > 0 && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpenAt(pathname)}
              className={barItem(Boolean(inRest))}
            >
              <span className={barIcon(Boolean(inRest))}>
                {inRest ? <inRest.icon size={20} /> : <IconMore size={20} />}
              </span>
              <span className="max-w-full truncate">{inRest ? inRest.label : 'Thêm'}</span>
            </button>
          )}
        </div>
      </nav>
      {rest.length > 0 && (
        <Dialog open={openAt === pathname} onClose={() => setOpenAt(null)} title="Thêm">
          <ul className="-mx-2 space-y-1">
            {rest.map(({ to, label: text, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={() => setOpenAt(null)}
                  className={({ isActive }) =>
                    `flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium transition ${
                      isActive ? 'bg-brand-soft text-brand-ink' : 'text-ink hover:bg-subtle'
                    }`
                  }
                >
                  <Icon size={20} /> {text}
                </NavLink>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>,
    document.body,
  );
}

/** Pages inside one section, e.g. practice, exams and review of a question bank. */
export function SegmentNav({ label, items }: { label: string; items: NavItem[] }) {
  const { pathname } = useLocation();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const open = ref.current?.querySelector('[aria-current="page"]');
    // "nearest" keeps the page itself from scrolling.
    if (open && 'scrollIntoView' in open) open.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);
  return (
    <nav
      ref={ref}
      aria-label={label}
      className="scroll-fade flex w-full gap-1 overflow-x-auto rounded-xl bg-muted p-1 sm:w-fit"
    >
      {items.map(({ to, label: text, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={segmentClass}>
          <span className="hidden sm:inline">
            <Icon size={16} />
          </span>
          {text}
        </NavLink>
      ))}
    </nav>
  );
}
