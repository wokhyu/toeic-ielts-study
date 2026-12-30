import { useState } from 'react';
import { Link } from 'react-router-dom';
import { isProgram } from '../content/index.ts';
import { useAuth } from '../lib/auth-context.ts';
import { formatDateVN, toDateVN } from '../lib/dates.ts';
import { db, errorMessage } from '../lib/supabase.ts';
import type { CourseId } from '../lib/types.ts';
import { useFocusWhen } from '../lib/useFocusWhen.ts';
import { Mascot } from './art/Mascot.tsx';
import { useFeedback } from './feedback-context.ts';
import { buttonClass, type ButtonVariant } from './styles.ts';
import { Button, Card } from './ui.tsx';

/** Asks an admin for a place in a course, again if an earlier request was turned down. */
export function EnrollButton({
  course,
  title,
  variant = 'primary',
}: {
  course: CourseId;
  /** The course's name, for the message and for screen readers. */
  title: string;
  variant?: ButtonVariant;
}) {
  const { enrollmentFor, refresh } = useAuth();
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);

  const request = async () => {
    setBusy(true);
    const { error } = await db().rpc('request_enrollment', { p_course: course });
    if (error) toast(`Chưa gửi được yêu cầu. ${errorMessage(error)}`, { tone: 'error' });
    else toast(`Đã gửi yêu cầu vào khóa ${title}`);
    await refresh();
    setBusy(false);
  };

  return (
    <Button variant={variant} onClick={() => void request()} disabled={busy}>
      {busy ? 'Đang gửi…' : enrollmentFor(course) ? 'Gửi lại yêu cầu' : 'Đăng ký khóa này'}
      <span className="sr-only"> ({title})</span>
    </Button>
  );
}

/** Shown in place of a course the learner cannot open yet. */
export function EnrollmentGate({ course }: { course: CourseId }) {
  const { courses, enrollmentFor, refresh } = useAuth();
  const [check, setCheck] = useState<'busy' | 'done' | null>(null);
  const title = courses.find((c) => c.id === course)?.title ?? course;
  const enrollment = enrollmentFor(course);
  const pending = enrollment?.status === 'pending';
  const status = useFocusWhen<HTMLParagraphElement>(pending);

  const checkAgain = async () => {
    setCheck('busy');
    // Once approved, the course opens in place of this card.
    await refresh();
    setCheck('done');
  };

  return (
    <Card className="mx-auto flex max-w-lg flex-col items-center py-8 text-center">
      <Mascot mood={pending ? 'sleepy' : 'thinking'} size={92} decorative />
      <h1 className="mt-3 text-xl font-semibold text-balance text-ink">{title}</h1>
      <p ref={status} tabIndex={-1} className="mt-2 max-w-sm text-sm text-ink-soft focus:outline-none">
        {pending
          ? `Yêu cầu gửi ngày ${formatDateVN(toDateVN(enrollment.requested_at))} đang chờ quản trị viên duyệt. Được duyệt là khóa học mở ngay tại đây.`
          : enrollment?.status === 'rejected'
            ? 'Yêu cầu vào khóa này đã bị từ chối. Bạn có thể gửi lại nếu nghĩ là nhầm.'
            : enrollment?.status === 'revoked'
              ? 'Bạn không còn trong khóa này. Muốn học tiếp thì gửi yêu cầu để quản trị viên xem lại.'
              : 'Khóa này cần quản trị viên duyệt. Gửi yêu cầu để được vào học.'}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {pending ? (
          <Button variant="secondary" onClick={() => void checkAgain()} disabled={check === 'busy'}>
            {check === 'busy' ? 'Đang kiểm tra…' : 'Kiểm tra lại'}
          </Button>
        ) : (
          <EnrollButton course={course} title={title} />
        )}
        {isProgram(course) && (
          <Link to={`/xem-truoc/${course}/lo-trinh`} className={buttonClass('ghost')}>
            Xem trước lộ trình
          </Link>
        )}
      </div>
      <p role="status" className="mt-3 text-sm text-ink-soft empty:hidden">
        {pending && check === 'done' && 'Vẫn đang chờ duyệt. Lát nữa bạn xem lại nhé.'}
      </p>
    </Card>
  );
}
