import { useCallback, useId, useState, type FormEvent } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Dialog } from '../../components/Dialog.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { FocusHeader } from '../../components/FocusHeader.tsx';
import { Badge, Button, Card, ErrorBox, Field, inputClass, PageSkeleton } from '../../components/ui.tsx';
import { isProgram } from '../../content/index.ts';
import type { Track } from '../../content/schema.ts';
import { useAuth } from '../../lib/auth-context.ts';
import { formatDateVN, toDateVN } from '../../lib/dates.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import {
  STATUS_LABEL,
  type AdminUserRow,
  type Course,
  type CourseId,
  type EnrollmentStatus,
} from '../../lib/types.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { loadLearner } from './learner-detail.ts';
import { LearnerInsights } from './LearnerInsights.tsx';
import { ADMIN_COURSES } from './useAdminCourse.ts';

type EnrollmentRow = AdminUserRow['enrollments'][number];

const STATUS_COLOR: Record<EnrollmentStatus, 'green' | 'yellow' | 'red' | 'gray'> = {
  approved: 'green',
  pending: 'yellow',
  rejected: 'red',
  revoked: 'gray',
};

/** The course chosen in the list the admin came from, e.g. "/admin/hoc-vien?khoa=ielts". */
function courseIn(path: string): CourseId | null {
  const id = new URLSearchParams(path.split('?')[1]).get('khoa');
  return ADMIN_COURSES.find((c) => c.id === id)?.id ?? null;
}

/** One account: its courses, how the learner is doing, and the admin right. */
export function AdminUserPage() {
  const userId = useParams().userId ?? '';
  // The list the admin came from, so the arrow leads back to it.
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/admin/hoc-vien';
  const { courses, session } = useAuth();
  const { toast } = useFeedback();
  const load = useCallback(() => loadLearner(userId), [userId]);
  const { data, error, reload } = useAsync(load);
  const [editing, setEditing] = useState<CourseId | null>(null);

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  // After a change the page stays in place while it reloads.
  if (data?.user.id !== userId) return <PageSkeleton />;
  const { user } = data;

  const save = async (course: Course, values: EnrollmentValues): Promise<string | null> => {
    const program = isProgram(course.id);
    const { error: err } = await db().rpc('admin_set_enrollment', {
      p_user: userId,
      p_course: course.id,
      p_status: values.status,
      // French is a single path, stored as track A.
      p_track: course.id === 'french' ? 'A' : program && values.track ? values.track : null,
      p_start_date: program && values.start ? values.start : null,
    });
    if (err) return errorMessage(err);
    setEditing(null);
    toast(`${course.title}: ${STATUS_LABEL[values.status].toLowerCase()}`);
    reload();
    return null;
  };
  const approve = async (course: Course, row: EnrollmentRow) => {
    const failed = await save(course, {
      status: 'approved',
      track: row.track ?? '',
      start: row.start_date ?? '',
    });
    if (failed) toast(`Chưa duyệt được. ${failed}`, { tone: 'error' });
  };

  return (
    <>
      <FocusHeader
        to={from}
        back={from.startsWith('/admin/tai-khoan') ? 'Tài khoản' : 'Học viên'}
        title={user.display_name || user.email}
        note={<span className="break-all">{user.email}</span>}
        aside={user.role === 'admin' && <Badge color="lilac">Quản trị</Badge>}
      />
      <div className="space-y-4">
        <Card className="!py-1">
          <h2 className="sr-only">Khóa học</h2>
          <ul className="divide-y divide-line">
            {courses.map((c) => {
              const row = user.enrollments.find((e) => e.course_id === c.id);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                      {c.title}
                      {row && <Badge color={STATUS_COLOR[row.status]}>{STATUS_LABEL[row.status]}</Badge>}
                    </p>
                    <p className="text-xs text-ink-muted">{enrollmentNote(c, row)}</p>
                  </div>
                  <div className="flex gap-2">
                    {row?.status === 'pending' && (
                      <Button size="sm" onClick={() => void approve(c, row)}>
                        Duyệt
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={`${row ? 'Sửa' : 'Thêm vào khóa'}: ${c.title}`}
                      onClick={() => setEditing(c.id)}
                    >
                      {row ? 'Sửa' : 'Thêm vào khóa'}
                    </Button>
                  </div>
                  <EnrollmentDialog
                    // Starts again from the saved values each time it opens.
                    key={editing === c.id ? 'open' : 'closed'}
                    open={editing === c.id}
                    course={c}
                    row={row}
                    onClose={() => setEditing(null)}
                    onSave={(values) => save(c, values)}
                  />
                </li>
              );
            })}
          </ul>
        </Card>

        <LearnerInsights detail={data} first={courseIn(from)} />

        <AccountCard user={user} self={user.id === session?.user.id} onChanged={reload} />
      </div>
    </>
  );
}

function enrollmentNote(course: Course, row: EnrollmentRow | undefined): string {
  if (!row) return 'Chưa đăng ký';
  if (row.status === 'pending') return `Gửi yêu cầu ngày ${formatDateVN(toDateVN(row.requested_at))}`;
  if (!isProgram(course.id)) return `Đăng ký ngày ${formatDateVN(toDateVN(row.requested_at))}`;
  const track = course.id === 'french' ? '' : row.track ? `Nhánh ${row.track}, ` : 'Chưa xếp nhánh, ';
  const start = row.start_date ? `bắt đầu ${formatDateVN(row.start_date)}` : 'chưa chọn ngày bắt đầu';
  const text = track + start;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

interface EnrollmentValues {
  status: EnrollmentStatus;
  track: Track | '';
  start: string;
}

function EnrollmentDialog({
  open,
  course,
  row,
  onClose,
  onSave,
}: {
  open: boolean;
  course: Course;
  row: EnrollmentRow | undefined;
  onClose(): void;
  /** Resolves to an error message, or null once saved. */
  onSave(values: EnrollmentValues): Promise<string | null>;
}) {
  const formId = useId();
  const [values, setValues] = useState<EnrollmentValues>({
    status: row?.status ?? 'approved',
    track: row?.track ?? '',
    start: row?.start_date ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const program = isProgram(course.id);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const failed = await onSave(values);
    setBusy(false);
    setError(failed);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={course.title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form={formId} disabled={busy}>
            {busy ? 'Đang lưu…' : row ? 'Lưu' : 'Thêm vào khóa'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(e) => void submit(e)} className="space-y-4">
        <Field label="Trạng thái">
          <select
            className={inputClass}
            value={values.status}
            onChange={(e) => setValues((v) => ({ ...v, status: e.target.value as EnrollmentStatus }))}
          >
            {(['approved', 'pending', 'rejected', 'revoked'] as const).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        {program && course.id !== 'french' && (
          <Field label="Nhánh">
            <select
              className={inputClass}
              value={values.track}
              onChange={(e) => setValues((v) => ({ ...v, track: e.target.value as Track | '' }))}
            >
              {/* The database keeps a track once it is set, so there is no way back to "none". */}
              {!row?.track && <option value="">Chưa xếp</option>}
              <option value="A">Nhánh A, nền tảng</option>
              <option value="B">Nhánh B, trung cấp</option>
              <option value="C">Nhánh C, nâng cao</option>
            </select>
          </Field>
        )}
        {program && (
          <Field label="Ngày bắt đầu" hint="Chọn thứ Hai để tuần học khớp với lịch.">
            <input
              type="date"
              required={Boolean(row?.start_date)}
              className={inputClass}
              value={values.start}
              onChange={(e) => setValues((v) => ({ ...v, start: e.target.value }))}
            />
          </Field>
        )}
        {error && <ErrorBox message={error} />}
      </form>
    </Dialog>
  );
}

function AccountCard({
  user,
  self,
  onChanged,
}: {
  user: AdminUserRow;
  /** Admins cannot take the right away from themselves. */
  self: boolean;
  onChanged(): void;
}) {
  const { confirm, toast } = useFeedback();
  const name = user.display_name || user.email;
  const admin = user.role === 'admin';

  const change = async () => {
    const sure = await confirm(
      admin
        ? {
            title: `Bỏ quyền quản trị của ${name}?`,
            body: 'Người này không còn vào được khu quản trị. Dữ liệu học tập giữ nguyên.',
            confirmLabel: 'Bỏ quyền quản trị',
            danger: true,
          }
        : {
            title: `Cấp quyền quản trị cho ${name}?`,
            body: 'Người này sẽ xem được dữ liệu của mọi học viên, duyệt tài khoản và sửa đáp án.',
            confirmLabel: 'Cấp quyền quản trị',
          },
    );
    if (!sure) return;
    const { error } = await db().rpc('admin_set_role', {
      p_user: user.id,
      p_role: admin ? 'learner' : 'admin',
    });
    if (error) toast(`Chưa đổi được quyền. ${errorMessage(error)}`, { tone: 'error' });
    else toast(admin ? `Đã bỏ quyền quản trị của ${name}` : `Đã cấp quyền quản trị cho ${name}`);
    onChanged();
  };

  return (
    <Card className="flex flex-wrap items-center gap-3 text-sm">
      <div className="min-w-0 flex-1 basis-48">
        <h2 className="font-semibold text-ink">Tài khoản</h2>
        <p className="text-ink-soft">
          Tạo ngày {formatDateVN(toDateVN(user.created_at))}
          {user.last_sign_in_at
            ? `, đăng nhập gần nhất ${formatDateVN(toDateVN(user.last_sign_in_at))}`
            : ', chưa đăng nhập lần nào'}
        </p>
      </div>
      {!self && (
        <Button variant="secondary" onClick={() => void change()}>
          {admin ? 'Bỏ quyền quản trị' : 'Cấp quyền quản trị'}
        </Button>
      )}
    </Card>
  );
}
