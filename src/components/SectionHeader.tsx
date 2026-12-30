import type { ReactNode } from 'react';
import type { CourseId } from '../lib/types.ts';
import { CourseArt } from './art/CourseArt.tsx';
import { SectionTabs, type NavItem } from './SectionNav.tsx';

/** Top of every course and admin page: the section, the page's name, and tabs on wide screens. */
export function SectionHeader({
  section,
  title,
  course,
  aside,
  items = [],
}: {
  section: string;
  title: string;
  /** Shows the course's picture. */
  course?: CourseId;
  aside?: ReactNode;
  items?: NavItem[];
}) {
  return (
    <header className="mb-5 overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-soft ring-1 ring-line">
      <div className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
        {course && <CourseArt course={course} className="h-14 w-20 shrink-0 rounded-xl sm:h-16 sm:w-32" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-ink-soft">{section}</p>
          <h1 className="text-xl font-semibold tracking-tight text-balance text-ink sm:text-2xl">{title}</h1>
        </div>
        {aside}
      </div>
      {items.length > 0 && <SectionTabs label={`Các trang của ${section}`} items={items} />}
    </header>
  );
}
