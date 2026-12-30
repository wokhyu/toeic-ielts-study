import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { IconBook, IconChart, IconId, IconTarget, IconUsers } from '../../components/icons.tsx';
import { SectionHeader } from '../../components/SectionHeader.tsx';
import { SectionBar, type NavItem } from '../../components/SectionNav.tsx';
import { PageSkeleton } from '../../components/ui.tsx';
import { pageName } from '../../lib/routes.ts';

/** Admin area: class overview, learners, question quality, accounts and the answer-key review. */
export function AdminLayout() {
  const { pathname, search } = useLocation();
  // Keep the chosen course (?khoa=…) when switching between analytics tabs.
  const keep = (path: string) => `${path}${search}`;
  const items: NavItem[] = [
    { to: keep('/admin'), label: 'Tổng quan', icon: IconChart, end: true },
    { to: keep('/admin/hoc-vien'), label: 'Học viên', icon: IconUsers },
    { to: keep('/admin/cau-hoi'), label: 'Câu hỏi', icon: IconTarget },
    { to: '/admin/tai-khoan', label: 'Tài khoản', icon: IconId },
    { to: '/admin/duyet-dap-an', label: 'Đáp án 11', icon: IconBook },
  ];
  return (
    <>
      {/* One account's page has its own heading with the way back. */}
      {!pathname.startsWith('/admin/nguoi-dung/') && (
        <SectionHeader
          section="Quản trị"
          title={pathname === '/admin' ? 'Tổng quan' : (pageName(pathname) ?? 'Quản trị')}
          items={items}
        />
      )}
      <Suspense key={pathname} fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
      <SectionBar label="Các trang quản trị" items={items} />
    </>
  );
}
