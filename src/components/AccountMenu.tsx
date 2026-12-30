import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.ts';
import { IconChevronDown, IconKey, IconLogOut, IconSettings } from './icons.tsx';

function initials(name: string | undefined) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase();
}

const row =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-ink transition hover:bg-subtle';

/** The signed-in learner's name, password, admin area and sign-out, behind their initials. */
export function AccountMenu() {
  const { session, profile, isAdmin, signOut } = useAuth();
  const { key } = useLocation();
  // Tied to the page it was opened on, so any navigation closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === key;
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpenAt(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpenAt(null);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div
      ref={box}
      className="relative"
      onBlur={(e) => {
        // Tabbing past the last item closes the panel.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpenAt(null);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="tai-khoan"
        aria-label={`Tài khoản: ${profile?.display_name ?? 'của bạn'}`}
        onClick={() => setOpenAt(open ? null : key)}
        className="flex min-h-10 items-center gap-2 rounded-full p-0.5 text-sm text-ink-soft transition hover:bg-muted hover:text-ink sm:pr-2 pointer-coarse:min-h-11"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink">
          {initials(profile?.display_name)}
        </span>
        <span className="hidden max-w-40 truncate font-medium sm:inline">{profile?.display_name}</span>
        <span className="hidden sm:inline">
          <IconChevronDown size={16} />
        </span>
      </button>
      {open && (
        <div
          id="tai-khoan"
          className="absolute top-full right-0 z-40 mt-2 w-64 animate-rise rounded-2xl bg-surface p-2 shadow-lift ring-1 ring-line"
        >
          <div className="mb-1 border-b border-line px-3 pt-1 pb-3">
            <p className="truncate font-semibold text-ink">{profile?.display_name}</p>
            <p className="truncate text-xs text-ink-muted">{session?.user.email}</p>
          </div>
          {isAdmin && (
            <Link to="/admin" className={row}>
              <IconSettings /> Quản trị
            </Link>
          )}
          <Link to="/doi-mat-khau" className={row}>
            <IconKey /> Đổi mật khẩu
          </Link>
          <button type="button" className={row} onClick={() => void signOut()}>
            <IconLogOut /> Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}
