import { Suspense, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.ts';
import { isFocusPath, sectionKey } from '../lib/routes.ts';
import { isSupabaseConfigured } from '../lib/supabase.ts';
import { useRouteEffects } from '../lib/useRouteEffects.ts';
import { useTheme } from '../lib/useTheme.ts';
import { AccountMenu } from './AccountMenu.tsx';
import { Mascot } from './art/Mascot.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { IconMoon, IconSun } from './icons.tsx';
import { buttonClass, iconButtonClass } from './styles.ts';
import { Notice, PageSkeleton } from './ui.tsx';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap transition ${
    isActive ? 'bg-brand-soft text-brand-ink' : 'text-ink-soft hover:bg-muted hover:text-ink'
  }`;

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={toggle}
      className={iconButtonClass}
      aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      title={dark ? 'Giao diện sáng' : 'Giao diện tối'}
    >
      {dark ? <IconSun /> : <IconMoon />}
    </button>
  );
}

export function Layout() {
  const { session, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  useRouteEffects(main);

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <a
        href="#noi-dung"
        onClick={(e) => {
          // The hash belongs to the router, so move focus here instead of following the link.
          e.preventDefault();
          main.current?.focus();
        }}
        className="sr-only rounded-xl bg-ink px-4 py-3 text-sm font-medium text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Đến nội dung chính
      </a>
      {/* While the learner works on one thing, the header scrolls away and leaves the screen to it. */}
      <header
        className={`z-30 border-b border-line bg-canvas/90 backdrop-blur ${
          isFocusPath(pathname) ? 'relative' : 'sticky top-0'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-4 sm:h-16">
          <Link
            to="/khoa-hoc"
            className="mr-1 flex items-center gap-2 font-semibold whitespace-nowrap text-ink"
          >
            <Mascot mood="happy" size={34} decorative />
            {/* In rem, so a larger text size in the browser hides it sooner. */}
            <span className={session ? 'max-[22.5rem]:sr-only' : 'max-[25.6rem]:sr-only'}>
              Học <span className="text-brand-ink">nhóm</span>
            </span>
          </Link>
          <nav aria-label="Trang chính" className="flex flex-1 gap-1">
            {/* On a phone a visitor's row is full; the logo leads to the same page. */}
            <span className={session ? 'contents' : 'hidden sm:contents'}>
              <NavLink to="/khoa-hoc" className={linkClass}>
                Khóa học
              </NavLink>
            </span>
            {isAdmin && (
              <span className="hidden sm:contents">
                <NavLink to="/admin" className={linkClass}>
                  Quản trị
                </NavLink>
              </span>
            )}
          </nav>
          <ThemeToggle />
          {session ? (
            <AccountMenu />
          ) : (
            <>
              <NavLink to="/dang-nhap" className={linkClass}>
                Đăng nhập
              </NavLink>
              <Link to="/dang-ky" className={buttonClass('primary', 'sm')}>
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </header>
      <main ref={main} id="noi-dung" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-5 sm:py-6">
        {!isSupabaseConfigured && (
          <div className="mb-4">
            <Notice>
              Bản build này chưa kết nối Supabase nên chưa đăng nhập được. Vẫn xem trước được lộ trình và bài
              test của TOEIC/IELTS.
            </Notice>
          </div>
        )}
        <ErrorBoundary page={pathname}>
          {/* Keyed by section, so moving to another one shows its placeholder at once. */}
          <Suspense key={sectionKey(pathname)} fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <footer className="site-footer mx-auto max-w-5xl px-4 pt-4 pb-8 text-center text-xs text-ink-muted">
        Học đều mỗi ngày một chút, Bé Cú tin bạn làm được.
      </footer>
    </div>
  );
}
