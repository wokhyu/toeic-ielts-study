import { Link } from 'react-router-dom';
import { CourseArt } from '../components/art/CourseArt.tsx';
import { Mascot } from '../components/art/Mascot.tsx';
import { EnrollButton } from '../components/EnrollmentGate.tsx';
import { IconClock } from '../components/icons.tsx';
import { buttonClass } from '../components/styles.ts';
import { Card, ErrorBox, PageSkeleton } from '../components/ui.tsx';
import { useAuth } from '../lib/auth-context.ts';
import { formatDateVN, toDateVN } from '../lib/dates.ts';
import { wrapTitle } from '../lib/text.ts';
import { enterPath, type Course } from '../lib/types.ts';
import { useFocusWhen } from '../lib/useFocusWhen.ts';
import { MyCourses } from './MyCourses.tsx';

/** Shown before sign-in (or without Supabase) so the catalog is never empty. */
const FALLBACK: Course[] = [
  {
    id: 'toeic',
    title: 'TOEIC Listening & Reading',
    description: 'Lộ trình 12 tuần, 3 nhánh A/B/C, có bài test đầu vào, flashcard và thi thử.',
    kind: 'roadmap',
    sort: 1,
  },
  {
    id: 'ielts',
    title: 'IELTS Academic',
    description: 'Lộ trình 26 tuần luyện 4 kỹ năng, chấm chéo Writing và luyện Speaking theo cặp.',
    kind: 'roadmap',
    sort: 2,
  },
  {
    id: 'french',
    title: 'Tiếng Pháp A1',
    description:
      'Lộ trình 26 tuần từ số 0 đến DELF A1, khoảng 45 phút mỗi ngày, có flashcard đọc giọng Pháp.',
    kind: 'roadmap',
    sort: 3,
  },
  {
    id: 'on-tap-11',
    title: 'Ôn tập Toán · Lý · Hóa 11',
    description: 'Ngân hàng câu hỏi theo chương: luyện tập từng chủ đề, thi thử có bấm giờ, ôn lại câu sai.',
    kind: 'question_bank',
    sort: 4,
  },
];

export function CoursesPage() {
  const { loading, session, courses, enrollmentFor, error, refresh } = useAuth();
  if (loading) return <PageSkeleton />;

  const list = courses.length > 0 ? courses : FALLBACK;
  const mine = list.filter((c) => enrollmentFor(c.id)?.status === 'approved');
  const others = list.filter((c) => !mine.includes(c));

  return (
    <div className="space-y-8">
      {error && <ErrorBox message={error} onRetry={() => void refresh()} />}
      {mine.length > 0 ? <MyCourses courses={mine} /> : session ? <FirstVisit list={list} /> : <Welcome />}
      {others.length > 0 && (
        <section>
          {mine.length > 0 && <h2 className="mb-3 text-lg font-semibold text-ink">Khóa khác</h2>}
          {!session && <h2 className="mb-3 text-lg font-semibold text-ink">Các khóa học</h2>}
          <div className="grid gap-4 sm:grid-cols-2">
            {others.map((c) => (
              <CourseCard key={c.id} course={c} level={mine.length > 0 || !session ? 3 : 2} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** For visitors: what the site is and how to get in. */
function Welcome() {
  const steps = [
    ['Tạo tài khoản', 'Chỉ cần email và một cái tên.'],
    ['Chọn khóa học', 'Gửi yêu cầu, quản trị viên duyệt là vào học.'],
    ['Học mỗi ngày một ít', 'Trang Hôm nay cho biết cần làm gì, xong việc nào tích việc đó.'],
  ];
  return (
    <Card variant="hero" className="sm:!p-8">
      <div className="flex items-center gap-4 sm:gap-6">
        <span className="shrink-0">
          <Mascot mood="cheer" size={96} decorative />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">
            Học nhóm cùng Bé Cú
          </h1>
          <p className="mt-1.5 max-w-xl text-ink-soft">
            Lộ trình từng ngày cho TOEIC, IELTS và tiếng Pháp, cùng ngân hàng câu hỏi Toán, Lý, Hóa 11.
          </p>
        </div>
      </div>
      <ol className="mt-6 grid gap-4 sm:grid-cols-3">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-semibold text-on-solid"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <span>
              <span className="block font-medium text-ink">{title}</span>
              <span className="mt-0.5 block text-sm text-ink-soft">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/dang-ky" className={buttonClass('primary')}>
          Tạo tài khoản
        </Link>
        <Link to="/dang-nhap" className={buttonClass('secondary')}>
          Đăng nhập
        </Link>
      </div>
    </Card>
  );
}

/** For members without a course yet. */
function FirstVisit({ list }: { list: Course[] }) {
  const { profile, enrollmentFor } = useAuth();
  const name = profile?.display_name?.trim().split(/\s+/).pop();
  const waiting = list.some((c) => enrollmentFor(c.id)?.status === 'pending');
  return (
    <div className="flex items-center gap-4">
      <Mascot mood={waiting ? 'sleepy' : 'happy'} size={72} decorative />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Chào {name ?? 'bạn'}!</h1>
        <p className="mt-0.5 text-ink-soft">
          {waiting
            ? 'Yêu cầu của bạn đang chờ quản trị viên duyệt. Trong lúc chờ, xem trước lộ trình nhé.'
            : 'Chọn khóa bạn muốn học rồi gửi yêu cầu. Quản trị viên duyệt là vào học được.'}
        </p>
      </div>
    </div>
  );
}

function CourseCard({ course: c, level }: { course: Course; level: 2 | 3 }) {
  const { session, enrollmentFor, isAdmin } = useAuth();
  const enrollment = enrollmentFor(c.id);
  const status = useFocusWhen<HTMLParagraphElement>(enrollment?.status === 'pending');
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <article className="flex flex-col overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-soft ring-1 ring-line">
      <CourseArt course={c.id} className="h-24 w-full" />
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <Heading className="text-lg font-semibold text-ink">{wrapTitle(c.title)}</Heading>
        <p className="mt-1 flex-1 text-sm text-ink-soft">{c.description}</p>
        {enrollment && enrollment.status !== 'approved' && (
          <p
            ref={status}
            tabIndex={-1}
            className="mt-3 flex items-center gap-1.5 text-sm font-medium text-warn-ink focus:outline-none"
          >
            <IconClock size={16} className="shrink-0" />
            {enrollment.status === 'pending'
              ? `Chờ duyệt, gửi ngày ${formatDateVN(toDateVN(enrollment.requested_at))}`
              : enrollment.status === 'rejected'
                ? 'Yêu cầu trước đã bị từ chối'
                : 'Bạn không còn trong khóa này'}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2 empty:hidden">
          {session && isAdmin && (
            <Link to={enterPath(c.id)} className={buttonClass('soft')}>
              Vào xem
            </Link>
          )}
          {session && !isAdmin && enrollment?.status !== 'pending' && (
            <EnrollButton course={c.id} title={c.title} variant="soft" />
          )}
          {c.kind === 'roadmap' && (
            <Link
              to={`/xem-truoc/${c.id}/lo-trinh`}
              className={buttonClass(
                session && enrollment?.status !== 'pending' ? 'ghost' : 'soft',
                'md',
                '!text-brand-ink',
              )}
            >
              Xem trước lộ trình
              <span className="sr-only"> {c.title}</span>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
