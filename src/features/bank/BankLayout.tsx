import { Suspense, useMemo } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { IconClock, IconGrowth, IconPencil, IconRepeat } from '../../components/icons.tsx';
import { SectionHeader } from '../../components/SectionHeader.tsx';
import { SectionBar, SegmentNav, type NavItem } from '../../components/SectionNav.tsx';
import { PageSkeleton } from '../../components/ui.tsx';
import { isFocusPath, pageName } from '../../lib/routes.ts';
import type { CourseId } from '../../lib/types.ts';
import { BankContext, SPEECH_LANG, type BankContextValue } from './context.ts';

/**
 * Practice, exams and review for one course's question bank. With a `title` the
 * bank is the whole course (on-tap-11) and gets the course header; without one it
 * is a part of a roadmap course, which already has it.
 */
export function BankLayout({ course, base, title }: { course: CourseId; base: string; title?: string }) {
  const { pathname } = useLocation();
  const value = useMemo<BankContextValue>(
    () => ({ course, base, lang: SPEECH_LANG[course] }),
    [course, base],
  );
  const items: NavItem[] = [
    { to: base, label: title ? 'Luyện tập' : 'Theo chủ đề', icon: IconPencil, end: true },
    { to: `${base}/thi-thu`, label: 'Thi thử', icon: IconClock },
    { to: `${base}/on-lai`, label: 'Ôn lại', icon: IconRepeat },
    // TOEIC/IELTS show progress as a page of the roadmap course instead.
    ...(title ? [{ to: `${base}/tien-bo`, label: 'Tiến bộ', icon: IconGrowth }] : []),
  ];
  const content = (
    <Suspense key={pathname.slice(base.length).split('/')[1] ?? ''} fallback={<PageSkeleton />}>
      <Outlet />
    </Suspense>
  );

  return (
    <BankContext.Provider value={value}>
      {isFocusPath(pathname) ? (
        content
      ) : title ? (
        <>
          <SectionHeader course={course} section={title} title={pageName(pathname) ?? title} items={items} />
          {content}
          <SectionBar label={`Các trang của ${title}`} items={items} />
        </>
      ) : (
        <>
          <div className="mb-5">
            <SegmentNav label="Luyện đề" items={items} />
          </div>
          {content}
        </>
      )}
    </BankContext.Provider>
  );
}
