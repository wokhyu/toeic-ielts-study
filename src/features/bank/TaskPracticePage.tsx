import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Mascot } from '../../components/art/Mascot.tsx';
import { Confetti } from '../../components/effects.tsx';
import { FocusHeader } from '../../components/FocusHeader.tsx';
import { IconClock } from '../../components/icons.tsx';
import { buttonClass } from '../../components/styles.ts';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  PageSkeleton,
  ProgressBar,
} from '../../components/ui.tsx';
import { tagLabel } from '../../content/bank.ts';
import { roadmaps } from '../../content/index.ts';
import type { PracticeLink, Program, Task } from '../../content/schema.ts';
import { useAuth } from '../../lib/auth-context.ts';
import { DAY_NAMES } from '../../lib/dates.ts';
import { findTask, taskWeek } from '../../lib/roadmap.ts';
import { percent } from '../../lib/streak.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { useBank } from './context.ts';
import { idsFrom, loadMockTests, loadQuestions, type OtQuestion, type Reveal } from './data.ts';
import { PracticeCard } from './PracticeCard.tsx';

const BATCH = 20;

type LinkOf<K extends PracticeLink['kind']> = Extract<PracticeLink, { kind: K }>;

/** `nv/:taskId`: the practice behind a roadmap task's "Làm ngay" button. */
export function TaskPracticePage() {
  const { taskId = '' } = useParams();
  const { course } = useBank();
  const program: Program | null = course === 'on-tap-11' ? null : course;
  const found = program ? findTask(roadmaps[program], taskId) : undefined;
  const link = found?.task.practice;

  if (!program || !found || !link) {
    return (
      <EmptyState
        title="Không tìm thấy việc này"
        mood="thinking"
        action={
          <Link to={program ? `/c/${program}/hom-nay` : '/khoa-hoc'} className={buttonClass('primary')}>
            Về trang Hôm nay
          </Link>
        }
      >
        Việc này có thể đã đổi tên hoặc không có phần luyện tập trên web.
      </EmptyState>
    );
  }
  const home = `/c/${program}/hom-nay`;

  return (
    <div className="mx-auto max-w-4xl">
      <FocusHeader
        to={home}
        back="trang Hôm nay"
        title={found.task.title}
        note={`${DAY_NAMES[found.day - 1]}, tuần ${found.week}`}
      />
      {link.kind === 'practice' ? (
        <TaskDrill key={taskId} task={found.task} link={link} program={program} home={home} />
      ) : link.kind === 'exam' ? (
        <TaskExam task={found.task} link={link} />
      ) : (
        <TaskMock task={found.task} program={program} />
      )}
    </div>
  );
}

/** Answer `count` questions of the task's tags; the server ticks the task when the count is reached. */
function TaskDrill({
  task,
  link,
  program,
  home,
}: {
  task: Task;
  link: LinkOf<'practice'>;
  program: Program;
  home: string;
}) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [queue, setQueue] = useState<OtQuestion[]>([]);
  const [pos, setPos] = useState(0);
  const [shown, setShown] = useState(1);
  const [answered, setAnswered] = useState(0);
  const [done, setDone] = useState(false);
  const [celebrate, setCelebrate] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // State updates happen only after the requests resolve, so these are safe to call from an effect.
  const fetchBatch = useCallback(
    () =>
      Promise.resolve(db().rpc('ot_task_question_ids', { p_task: task.id, p_limit: BATCH }))
        .then((res) => loadQuestions(idsFrom(unwrap(res), 'ot_task_question_ids')))
        .then(
          (questions) => {
            setQueue(questions);
            setPos(0);
          },
          (e: unknown) => setError(errorMessage(e)),
        )
        .finally(() => setLoading(false)),
    [task.id],
  );

  useEffect(() => {
    void fetchBatch();
    if (!userId) return;
    void Promise.all([
      db().rpc('ot_task_answer_counts', { p_course: program }),
      db().from('task_progress').select('task_id').eq('task_id', task.id).eq('user_id', userId),
    ]).then(([counts, ticked]) => {
      const rows = (counts.data ?? []) as { task_id: string; answered: number }[];
      setAnswered(rows.find((r) => r.task_id === task.id)?.answered ?? 0);
      setDone((ticked.data ?? []).length > 0);
    });
  }, [fetchBatch, program, task.id, userId]);

  const onResult = (r: Reveal) => {
    if (!r.task) return;
    setAnswered(r.task.answered);
    if (r.task.done && !done) setCelebrate((n) => n + 1);
    setDone(r.task.done);
  };

  const load = () => {
    setLoading(true);
    setError(null);
    void fetchBatch();
  };

  const next = () => {
    setShown((n) => n + 1);
    if (pos + 1 < queue.length) setPos(pos + 1);
    else load();
  };

  const q = queue[pos];
  const shownCount = Math.min(answered, link.count);

  return (
    <div className="space-y-4">
      <Card variant="soft" className="relative space-y-3">
        <Confetti fire={celebrate} pieces={30} />
        {done ? (
          <div className="flex flex-wrap items-center gap-3">
            <Mascot mood="cheer" size={56} decorative />
            <div className="min-w-0 flex-1 basis-48">
              <p className="font-semibold text-ok-ink">Xong việc này rồi!</p>
              <p className="text-sm text-ink-soft">
                Trang Hôm nay đã tích sẵn. Muốn luyện thêm thì cứ làm tiếp bên dưới.
              </p>
            </div>
            <Link to={home} className={buttonClass('primary', 'sm')}>
              Về Hôm nay
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="text-ink">
                Đã làm <b className="tabular-nums">{shownCount}</b>/{link.count} câu
              </span>
              <span className="text-xs text-ink-muted">Đủ {link.count} câu thì việc này tự được tích</span>
            </div>
            <ProgressBar value={percent(shownCount, link.count)} label="Số câu đã làm" />
          </>
        )}
        <div className="flex flex-wrap gap-1">
          {link.tags.map((t) => (
            <Badge key={t}>{tagLabel(program, t)}</Badge>
          ))}
        </div>
      </Card>
      {error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : loading ? (
        <PageSkeleton />
      ) : !q ? (
        <EmptyState title="Phần này chưa có câu hỏi">
          Bé Cú đang soạn thêm. Bạn quay lại trang Hôm nay và tự tích khi đã làm bằng sách nhé.
        </EmptyState>
      ) : (
        <PracticeCard
          key={`${q.id}:${shown}`}
          q={q}
          index={shown}
          follows={shown > 1}
          onNext={next}
          task={task.id}
          onResult={onResult}
        />
      )}
    </div>
  );
}

interface TaskAttempt {
  id: number;
  deadline_at: string | null;
  submitted_at: string | null;
}

/** A timed mini test made of the task's parts; the server ticks the task on submit. */
function TaskExam({ task, link }: { task: Task; link: LinkOf<'exam'> }) {
  const navigate = useNavigate();
  const { base } = useBank();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [busy, setBusy] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const rows = unwrap(
      await db()
        .from('ot_attempts')
        .select('id, deadline_at, submitted_at')
        .eq('task_id', task.id)
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .limit(1),
    ) as TaskAttempt[];
    const last = rows[0] ?? null;
    // Still running: not submitted and before its deadline, so "Làm tiếp" resumes it.
    const open =
      last !== null &&
      !last.submitted_at &&
      (!last.deadline_at || new Date(last.deadline_at).getTime() > Date.now());
    return { last, open };
  }, [task.id, userId]);
  const { data, loading, error, reload } = useAsync(load);
  const last = data?.last ?? null;

  const start = async () => {
    setBusy(true);
    setStartError(null);
    const { data: id, error: err } = await db().rpc('ot_start_task_exam', { p_task: task.id });
    setBusy(false);
    if (err)
      setStartError(
        /no questions/.test(err.message) ? 'Ngân hàng chưa đủ câu cho bài này.' : errorMessage(err),
      );
    else navigate(`${base}/thi-thu/${id}`);
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-3">
        <Mascot mood="thinking" size={56} decorative />
        <div>
          <p className="font-semibold text-ink">Mini test có bấm giờ</p>
          <p className="flex items-center gap-1 text-sm text-ink-soft">
            <IconClock size={14} /> {link.minutes} phút, hết giờ bài tự nộp
          </p>
        </div>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {link.parts.map((p) => (
          <li key={p.label} className="rounded-2xl bg-subtle p-3 text-sm">
            <span className="font-medium text-ink">{p.label}</span>
            <span className="ml-2 text-ink-soft">{p.count} câu</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-ink-soft">
        Câu hỏi lấy ngẫu nhiên từ ngân hàng, giữ nguyên từng đoạn hội thoại và bài đọc. Nộp bài xong, việc này
        tự được tích và các câu sai vào mục Ôn lại.
      </p>
      {startError && <ErrorBox message={startError} />}
      <div className="flex flex-wrap gap-2">
        {data?.open && last ? (
          <Button onClick={() => navigate(`${base}/thi-thu/${last.id}`)}>Làm tiếp bài đang dở</Button>
        ) : (
          <Button onClick={() => void start()} disabled={busy}>
            {last ? 'Làm bài mới' : 'Bắt đầu'}
          </Button>
        )}
        {last?.submitted_at && (
          <Link to={`${base}/ket-qua/${last.id}`} className={buttonClass('ghost')}>
            Xem kết quả lần trước
          </Link>
        )}
      </div>
    </Card>
  );
}

/** The site's mock test for the task's week; submitting it ticks the task. */
function TaskMock({ task, program }: { task: Task; program: Program }) {
  const navigate = useNavigate();
  const { base } = useBank();
  const week = taskWeek(task.id);
  const load = useCallback(
    async () => (await loadMockTests(program)).find((m) => m.week === week) ?? null,
    [program, week],
  );
  const { data: mock, loading, error, reload } = useAsync(load);
  const [busy, setBusy] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const scores = `/c/${program}/diem-thi-thu`;

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!mock) {
    return (
      <EmptyState
        title="Đề thi thử tuần này chưa có trên web"
        mood="sleepy"
        action={
          <Link to={scores} className={buttonClass('primary')}>
            Nhập điểm thi thử
          </Link>
        }
      >
        Cả nhóm làm đề trong sách cùng giờ, rồi nhập điểm ở trang Điểm thi thử và tự tích việc này.
      </EmptyState>
    );
  }

  const start = async () => {
    setBusy(true);
    setStartError(null);
    const { data: id, error: err } = await db().rpc('ot_start_mock', { p_test: mock.id });
    setBusy(false);
    if (err) setStartError(errorMessage(err));
    else navigate(`${base}/thi-thu/${id}`);
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-3">
        <Mascot mood="cheer" size={56} decorative />
        <div>
          <p className="font-semibold text-ink">{mock.title}</p>
          <p className="flex items-center gap-1 text-sm text-ink-soft">
            <IconClock size={14} /> {mock.minutes} phút, gồm {mock.sections.map((s) => s.label).join(' và ')}
          </p>
        </div>
      </div>
      <p className="text-sm text-ink-soft">
        Nộp bài xong, điểm quy đổi được lưu vào trang Điểm thi thử và việc này tự được tích. Đề trên web là
        bản rút gọn để ước lượng điểm; nếu cả nhóm làm full test trong sách, hãy{' '}
        <Link to={scores} className="font-medium text-brand-ink hover:underline">
          nhập điểm
        </Link>{' '}
        và tự tích việc này.
      </p>
      {startError && <ErrorBox message={startError} />}
      <Button onClick={() => void start()} disabled={busy}>
        Bắt đầu thi thử
      </Button>
    </Card>
  );
}
