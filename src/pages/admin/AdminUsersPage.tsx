import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconCheck, IconChevronRight } from '../../components/icons.tsx';
import { Badge, Button, Card, ErrorBox, inputClass, PageSkeleton } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth-context.ts';
import { formatDateVN, toDateVN } from '../../lib/dates.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { searchKey } from '../../lib/text.ts';
import { STATUS_LABEL, type AdminUserRow, type CourseId, type EnrollmentStatus } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { ADMIN_COURSES } from './useAdminCourse.ts';

const STATUS_COLOR: Record<EnrollmentStatus, 'green' | 'yellow' | 'red' | 'gray'> = {
  approved: 'green',
  pending: 'yellow',
  rejected: 'red',
  revoked: 'gray',
};

const shortName = (id: CourseId) => ADMIN_COURSES.find((c) => c.id === id)?.label ?? id;

export function AdminUsersPage() {
  const { courses } = useAuth();
  const { toast } = useFeedback();
  const load = useCallback(async () => unwrap(await db().rpc('admin_list_users')) as AdminUserRow[], []);
  const { data, error, reload } = useAsync(load);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const courseTitle = (id: string) => courses.find((c) => c.id === id)?.title ?? id;

  const pending = useMemo(
    () =>
      (data ?? [])
        .flatMap((u) =>
          u.enrollments.filter((e) => e.status === 'pending').map((e) => ({ user: u, enrollment: e })),
        )
        // The one who has waited longest comes first.
        .sort((a, b) => a.enrollment.requested_at.localeCompare(b.enrollment.requested_at)),
    [data],
  );

  const needle = searchKey(query);
  const filtered = (data ?? []).filter((u) => searchKey(`${u.email} ${u.display_name}`).includes(needle));

  const decide = async (user: AdminUserRow, course: CourseId, status: EnrollmentStatus) => {
    setBusy(`${user.id}-${course}`);
    const { error: err } = await db().rpc('admin_set_enrollment', {
      p_user: user.id,
      p_course: course,
      p_status: status,
    });
    setBusy(null);
    reload();
    if (err) {
      toast(`Chưa lưu được. ${errorMessage(err)}`, { tone: 'error' });
      return;
    }
    // The row and its buttons are about to go; keep the keyboard where the next request is.
    heading.current?.focus({ preventScroll: true });
    if (status === 'pending') return;
    const name = user.display_name || user.email;
    toast(
      status === 'approved'
        ? `Đã duyệt ${name} vào ${shortName(course)}`
        : `Đã từ chối ${name} vào ${shortName(course)}`,
      { action: { label: 'Hoàn tác', onClick: () => void decide(user, course, 'pending') } },
    );
  };

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <PageSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <section>
        <h2 ref={heading} tabIndex={-1} className="mb-2 font-semibold text-ink focus:outline-none">
          Yêu cầu chờ duyệt{pending.length > 0 && ` (${pending.length})`}
        </h2>
        <Card className="!py-1">
          {pending.length === 0 ? (
            <p className="flex items-center gap-2 py-3 text-sm text-ink-soft">
              <IconCheck className="text-ok-ink" /> Không còn yêu cầu nào.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {pending.map(({ user, enrollment }) => {
                const key = `${user.id}-${enrollment.course_id}`;
                return (
                  <li key={key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
                    <div className="min-w-0 flex-1 basis-60">
                      <Link
                        to={`/admin/nguoi-dung/${user.id}`}
                        state={{ from: '/admin/tai-khoan' }}
                        className="font-medium text-brand-ink hover:underline"
                      >
                        {user.display_name || user.email}
                      </Link>
                      <p className="text-ink">{courseTitle(enrollment.course_id)}</p>
                      <p className="flex flex-wrap gap-x-3 text-xs text-ink-muted">
                        <span className="break-all">{user.email}</span>
                        <span>gửi ngày {formatDateVN(toDateVN(enrollment.requested_at))}</span>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        disabled={busy === key}
                        onClick={() => void decide(user, enrollment.course_id, 'approved')}
                      >
                        Duyệt
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busy === key}
                        onClick={() => void decide(user, enrollment.course_id, 'rejected')}
                      >
                        Từ chối
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="font-semibold text-ink">Tài khoản ({data.length})</h2>
          <input
            type="search"
            className={`${inputClass} sm:max-w-xs`}
            aria-label="Tìm tài khoản"
            placeholder="Tìm theo tên hoặc email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Card className="overflow-hidden !p-0">
          {filtered.length === 0 ? (
            <p className="p-5 text-sm text-ink-soft">Không có tài khoản nào khớp "{query.trim()}".</p>
          ) : (
            <ul className="divide-y divide-line">
              {filtered.map((u) => (
                <li key={u.id}>
                  <Link
                    to={`/admin/nguoi-dung/${u.id}`}
                    state={{ from: '/admin/tai-khoan' }}
                    className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-subtle sm:px-5"
                  >
                    <span className="grid min-w-0 flex-1 gap-x-4 gap-y-2 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-center">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-medium text-ink">
                            {u.display_name || '(chưa đặt tên)'}
                          </span>
                          {u.role === 'admin' && <Badge color="lilac">Quản trị</Badge>}
                        </span>
                        <span className="block truncate text-xs text-ink-muted">{u.email}</span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {u.enrollments.map((e) => (
                          <Badge key={e.course_id} color={STATUS_COLOR[e.status]}>
                            {shortName(e.course_id)}
                            {e.status === 'approved'
                              ? e.track && e.course_id !== 'french' && ` nhánh ${e.track}`
                              : `: ${STATUS_LABEL[e.status].toLowerCase()}`}
                          </Badge>
                        ))}
                        <span className="text-xs text-ink-muted md:ml-auto">
                          {u.last_sign_in_at
                            ? `Đăng nhập ${formatDateVN(toDateVN(u.last_sign_in_at))}`
                            : 'Chưa đăng nhập'}
                        </span>
                      </span>
                    </span>
                    <IconChevronRight className="shrink-0 text-ink-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
