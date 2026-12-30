import { Suspense, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  IconCalendar,
  IconCards,
  IconChart,
  IconGrowth,
  IconMic,
  IconPencil,
  IconSparkle,
  IconTarget,
  IconTrophy,
} from '../../components/icons.tsx';
import { SectionHeader } from '../../components/SectionHeader.tsx';
import { SectionBar, SegmentNav, type NavItem } from '../../components/SectionNav.tsx';
import { buttonClass } from '../../components/styles.ts';
import { EmptyState, PageSkeleton, selectClass } from '../../components/ui.tsx';
import { trackInfo } from '../../content/index.ts';
import type { Program, Track } from '../../content/schema.ts';
import { useAuth } from '../../lib/auth-context.ts';
import { isFocusPath, pageName } from '../../lib/routes.ts';
import type { RoadmapContext } from './context.ts';

const TITLES: Record<Program, string> = {
  toeic: 'TOEIC Listening & Reading',
  ielts: 'IELTS Academic',
  french: 'Tiếng Pháp A1',
};

/** The course's pages, most used first: on phones the first four make the bottom bar. */
function pagesOf(program: Program, base: string, preview: boolean): NavItem[] {
  const tested = program !== 'french';
  const roadmap = { to: `${base}/lo-trinh`, label: 'Lộ trình', icon: IconCalendar };
  const placement = { to: `${base}/bai-test`, label: 'Bài test', icon: IconTarget };
  if (preview) return tested ? [roadmap, placement] : [roadmap];
  return [
    { to: `${base}/hom-nay`, label: 'Hôm nay', icon: IconSparkle },
    roadmap,
    ...(tested ? [{ to: `${base}/luyen`, label: 'Luyện đề', icon: IconPencil }] : []),
    ...(program === 'ielts' ? [{ to: `${base}/viet-noi`, label: 'Viết & Nói', icon: IconMic }] : []),
    { to: `${base}/flashcard`, label: 'Flashcard', icon: IconCards },
    { to: `${base}/tien-bo`, label: 'Tiến bộ', icon: IconGrowth },
    { to: `${base}/diem-thi-thu`, label: 'Điểm thi thử', icon: IconChart },
    { to: `${base}/xep-hang`, label: 'Xếp hạng', icon: IconTrophy },
    ...(tested ? [placement] : []),
  ];
}

export function RoadmapLayout({ program, preview }: { program: Program; preview: boolean }) {
  const { session, enrollmentFor } = useAuth();
  const { pathname } = useLocation();
  const enrollment = preview ? undefined : enrollmentFor(program);
  const [previewTrack, setPreviewTrack] = useState<Track>('B');
  const usePreviewTrack = preview || enrollment?.status !== 'approved';
  // French is a single path: no entry test, everyone is on track A.
  const tested = program !== 'french';
  const track = !tested ? 'A' : usePreviewTrack ? previewTrack : (enrollment?.track ?? null);
  const base = preview ? `/xem-truoc/${program}` : `/c/${program}`;

  const ctx: RoadmapContext = {
    program,
    title: TITLES[program],
    track,
    startDate: usePreviewTrack ? null : (enrollment?.start_date ?? null),
    enrollment,
    preview: usePreviewTrack,
    setPreviewTrack,
  };

  const page = pathname.split('/')[3];
  const needsTrack = !track && (page === 'hom-nay' || page === 'lo-trinh');
  const content = needsTrack ? (
    <EmptyState
      title="Xếp nhánh trước khi bắt đầu"
      mood="thinking"
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Link to={`${base}/bai-test`} className={buttonClass('primary')}>
            Làm bài test
          </Link>
          <Link to={`${base}/bai-test?cach=diem`} className={buttonClass('secondary')}>
            Tôi đã có điểm thi thật
          </Link>
        </div>
      }
    >
      Lộ trình có 3 nhánh theo trình độ. Bài test 50 câu, khoảng 40 phút, sẽ chọn nhánh hợp với bạn và mở việc
      cho từng ngày.
    </EmptyState>
  ) : (
    <Suspense key={page} fallback={<PageSkeleton />}>
      <Outlet context={ctx} />
    </Suspense>
  );
  if (isFocusPath(pathname)) return content;

  const items = pagesOf(program, base, preview);
  const info = track ? trackInfo(program, track) : undefined;
  return (
    <>
      <SectionHeader
        course={program}
        section={TITLES[program]}
        title={pageName(pathname) ?? TITLES[program]}
        items={preview ? [] : items}
        aside={
          usePreviewTrack && tested ? (
            <label className="flex flex-col gap-1 text-xs text-ink-soft sm:flex-row sm:items-center sm:gap-2 sm:text-sm">
              Xem nhánh
              <select
                className={selectClass}
                value={previewTrack}
                onChange={(e) => setPreviewTrack(e.target.value as Track)}
              >
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
              </select>
            </label>
          ) : info ? (
            <p className="hidden text-right text-sm text-ink-soft sm:block">
              {info.label}
              <span className="block font-medium text-ink">Mục tiêu {info.target}</span>
            </p>
          ) : null
        }
      />
      {preview && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <SegmentNav label={`Xem trước ${TITLES[program]}`} items={items} />
          <p className="text-sm text-ink-soft sm:ml-auto">Đang xem trước, tiến độ không được lưu.</p>
          <Link to={session ? '/khoa-hoc' : '/dang-ky'} className={buttonClass('primary', 'sm')}>
            Đăng ký để học
          </Link>
        </div>
      )}
      {content}
      {!preview && <SectionBar label={`Các trang của ${TITLES[program]}`} items={items} />}
    </>
  );
}
