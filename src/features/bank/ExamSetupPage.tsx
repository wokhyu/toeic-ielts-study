import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconChevronDown, IconChevronRight, IconClock } from '../../components/icons.tsx';
import { buttonClass } from '../../components/styles.ts';
import {
  Badge,
  Button,
  Card,
  checkClass,
  ErrorBox,
  Field,
  inputClass,
  PageSkeleton,
} from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth-context.ts';
import { formatDateVN, toDateVN } from '../../lib/dates.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { useBank } from './context.ts';
import {
  loadMockTests,
  loadTopicTree,
  toTree,
  TYPE_LABEL,
  type MockTest,
  type QuestionType,
  type TopicRow,
} from './data.ts';
import { attemptScore, type AttemptSummary } from './results.ts';

const OT_TYPES: QuestionType[] = ['mcq', 'truefalse', 'short'];

interface OpenAttempt {
  id: number;
  mode: 'exam' | 'mock';
  started_at: string;
  deadline_at: string | null;
}

export function ExamSetupPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const { confirm } = useFeedback();
  const { course, base } = useBank();
  const userId = session?.user.id ?? '';
  const load = useCallback(async () => {
    const attempts = () => db().from('ot_attempts');
    const [rows, mocks, open, past] = await Promise.all([
      loadTopicTree(course),
      course === 'on-tap-11' ? Promise.resolve([]) : loadMockTests(course),
      attempts()
        .select('id, mode, started_at, deadline_at')
        .eq('user_id', userId)
        .eq('course_id', course)
        .is('submitted_at', null)
        .order('started_at', { ascending: false })
        .limit(3),
      attempts()
        .select('id, mode, submitted_at, score, max_score, config')
        .eq('user_id', userId)
        .eq('course_id', course)
        .not('submitted_at', 'is', null)
        .order('submitted_at', { ascending: false })
        .limit(10),
    ]);
    const now = Date.now();
    return {
      tree: toTree(rows),
      mocks,
      // Past its deadline an exam only waits to be handed in, which opening it does.
      open: (unwrap(open) as OpenAttempt[]).map((a) => ({
        ...a,
        minutesLeft: a.deadline_at
          ? Math.max(0, Math.ceil((new Date(a.deadline_at).getTime() - now) / 60_000))
          : null,
      })),
      past: unwrap(past) as AttemptSummary[],
    };
  }, [course, userId]);
  const { data, loading, error, reload } = useAsync(load);
  const [topics, setTopics] = useState<ReadonlySet<number>>(new Set());
  const [count, setCount] = useState('20');
  const [minutes, setMinutes] = useState('30');
  const [types, setTypes] = useState<ReadonlySet<QuestionType>>(new Set(['mcq']));
  const [busy, setBusy] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  if (loading) return <PageSkeleton rows={5} />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;

  const open = async (start: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    setBusy(true);
    setStartError(null);
    const { data: id, error: err } = await start;
    setBusy(false);
    if (!err) navigate(`${base}/thi-thu/${String(id)}`);
    else
      setStartError(
        /no questions/.test(err.message) ? 'Không có câu hỏi phù hợp với lựa chọn.' : errorMessage(err),
      );
  };

  const startMock = async (mock: MockTest) => {
    const ok = await confirm({
      title: mock.title,
      body: `Đồng hồ ${mock.minutes} phút chạy ngay khi bắt đầu, mỗi bài nghe chỉ phát một lần. Nên làm khi rảnh trọn thời gian đó.`,
      confirmLabel: 'Bắt đầu thi',
    });
    if (ok) void open(db().rpc('ot_start_mock', { p_test: mock.id }));
  };

  const questions = Number(count);
  const time = Number(minutes);
  const start = () => {
    if (!Number.isInteger(questions) || questions < 1 || questions > 100) {
      setStartError('Số câu từ 1 đến 100.');
      return;
    }
    if (minutes.trim() === '' || !Number.isInteger(time) || time < 0 || time > 240) {
      setStartError('Thời gian từ 0 đến 240 phút; 0 là không giới hạn.');
      return;
    }
    void open(
      db().rpc('ot_start_exam', {
        p_topic_ids: [...topics],
        p_count: questions,
        p_minutes: time,
        p_types: course === 'on-tap-11' ? [...types] : ['mcq', 'short'],
      }),
    );
  };

  const setMany = (ids: number[], on: boolean) =>
    setTopics((set) => {
      const next = new Set(set);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  return (
    <div className="space-y-6">
      {data.open.length > 0 && (
        <Card variant="hero">
          <h2 className="font-semibold text-ink">Bài đang làm dở</h2>
          <ul className="mt-2 space-y-2">
            {data.open.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                <span className="min-w-0 flex-1 basis-48 text-ink-soft">
                  {a.mode === 'mock' ? 'Thi thử' : 'Bài thi'} ngày {formatDateVN(toDateVN(a.started_at))},{' '}
                  {a.minutesLeft === null
                    ? 'không giới hạn giờ'
                    : a.minutesLeft > 0
                      ? `còn ${a.minutesLeft} phút`
                      : 'đã hết giờ'}
                </span>
                <Link to={`${base}/thi-thu/${a.id}`} className={buttonClass('primary', 'sm')}>
                  {a.minutesLeft === 0 ? 'Nộp và xem kết quả' : 'Làm tiếp'}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.mocks.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-ink">Đề thi thử</h2>
          <p className="mt-1 mb-3 max-w-2xl text-sm text-ink-soft">
            Làm như thi thật: bấm giờ, mỗi bài nghe chỉ phát một lần. Điểm quy đổi là ước lượng và tự lưu vào
            biểu đồ điểm.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.mocks.map((m) => (
              <li key={m.id}>
                <Card className="flex h-full flex-col gap-3">
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-medium text-ink">{m.title}</h3>
                      {m.week && (
                        <span className="shrink-0">
                          <Badge color="yellow">Tuần {m.week}</Badge>
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                      <IconClock size={14} className="shrink-0" /> {m.minutes} phút,{' '}
                      {m.sections.map((s) => s.label).join(' và ')}
                    </p>
                  </div>
                  <Button
                    variant="soft"
                    className="self-start"
                    onClick={() => void startMock(m)}
                    disabled={busy}
                  >
                    Bắt đầu
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold text-ink">Tự tạo bài thi</h2>
        <p className="mt-1 mb-3 text-sm text-ink-soft">Chọn phần muốn thi, số câu và thời gian.</p>
        <Card className="!pb-0">
          <div className="space-y-5">
            {data.tree.map((s) => {
              const ids = s.chapters.flatMap((c) => c.topics.map((t) => t.topic_id));
              const all = ids.every((id) => topics.has(id));
              return (
                <fieldset key={s.id}>
                  <legend className="sr-only">{s.name}</legend>
                  <div className="flex items-center justify-between gap-3 border-b border-line pb-1">
                    <p aria-hidden="true" className="font-semibold text-ink">
                      {s.name}
                    </p>
                    <Button variant="ghost" size="sm" className="-mr-2" onClick={() => setMany(ids, !all)}>
                      {all ? 'Bỏ chọn' : 'Chọn hết'}
                      <span className="sr-only"> {s.name}</span>
                    </Button>
                  </div>
                  <div className="divide-y divide-line">
                    {s.chapters.map((c) => (
                      <ChapterPicker
                        key={c.id}
                        name={c.name}
                        topics={c.topics}
                        picked={topics}
                        onPick={setMany}
                      />
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Số câu" hint="Từ 1 đến 100">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                className={inputClass}
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
            </Field>
            <Field label="Thời gian (phút)" hint="Nhập 0 nếu không muốn giới hạn">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={240}
                className={inputClass}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              />
            </Field>
            {course === 'on-tap-11' && (
              <fieldset className="text-sm sm:col-span-2">
                <legend className="mb-1 font-medium text-ink-soft">Dạng câu</legend>
                <div className="flex flex-wrap gap-x-6">
                  {OT_TYPES.map((t) => (
                    <label key={t} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        className={checkClass}
                        checked={types.has(t)}
                        onChange={() =>
                          setTypes((set) => {
                            const next = new Set(set);
                            if (!next.delete(t)) next.add(t);
                            return next;
                          })
                        }
                      />
                      {TYPE_LABEL[t]}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
          {/* The choices can be long; what they add up to, and the way on, stay in view. */}
          <div className="sticky bottom-(--bottom-bar) z-10 -mx-4 mt-5 rounded-b-[var(--radius-card)] border-t border-line bg-surface px-4 py-3 sm:-mx-5 sm:px-5">
            {startError && (
              <div className="mb-3">
                <ErrorBox message={startError} />
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-ink-soft">
                {topics.size === 0
                  ? 'Chọn ít nhất một chủ đề'
                  : types.size === 0
                    ? 'Chọn ít nhất một dạng câu'
                    : `Đã chọn ${topics.size} chủ đề`}
              </p>
              <Button onClick={start} disabled={busy || topics.size === 0 || types.size === 0}>
                Bắt đầu thi
              </Button>
            </div>
          </div>
        </Card>
      </section>

      {data.past.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold text-ink">Bài đã thi</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-soft ring-1 ring-line">
            {data.past.map((a) => (
              <li key={a.id}>
                <Link
                  to={`${base}/ket-qua/${a.id}`}
                  className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm transition hover:bg-subtle"
                >
                  <span className="flex-1 text-ink">
                    {a.mode === 'mock' ? 'Thi thử' : 'Bài thi'} ngày{' '}
                    {formatDateVN(toDateVN(a.submitted_at ?? ''))}
                  </span>
                  <span className="font-semibold text-ink tabular-nums">{attemptScore(course, a)}</span>
                  <IconChevronRight className="shrink-0 text-ink-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** A chapter to tick as a whole, with its topics one tap away. */
function ChapterPicker({
  name,
  topics,
  picked,
  onPick,
}: {
  name: string;
  topics: TopicRow[];
  picked: ReadonlySet<number>;
  onPick(ids: number[], on: boolean): void;
}) {
  const [open, setOpen] = useState(false);
  const ids = topics.map((t) => t.topic_id);
  const on = ids.filter((id) => picked.has(id)).length;
  const all = on === ids.length;
  return (
    <div className="py-1">
      <div className="flex items-center gap-2">
        <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm font-medium text-ink">
          <input
            type="checkbox"
            className={checkClass}
            checked={all}
            ref={(el) => {
              if (el) el.indeterminate = on > 0 && !all;
            }}
            onChange={() => onPick(ids, !all)}
          />
          <span className="min-w-0">
            {name}
            <span className="ml-2 font-normal whitespace-nowrap text-ink-muted">
              {topics.reduce((n, t) => n + t.total, 0)} câu
            </span>
          </span>
        </label>
        {topics.length > 1 && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={open}
            aria-label={`Các chủ đề của ${name}`}
            className="shrink-0 !px-2"
            onClick={() => setOpen((o) => !o)}
          >
            {on}/{ids.length}
            <IconChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} />
          </Button>
        )}
      </div>
      {open && (
        <div className="mb-2 ml-8 grid sm:grid-cols-2 sm:gap-x-4">
          {topics.map((t) => (
            <label
              key={t.topic_id}
              className="flex min-h-10 cursor-pointer items-center gap-3 text-sm text-ink-soft"
            >
              <input
                type="checkbox"
                className={checkClass}
                checked={picked.has(t.topic_id)}
                onChange={() => onPick([t.topic_id], !picked.has(t.topic_id))}
              />
              <span className="min-w-0">
                {t.topic_name} <span className="whitespace-nowrap text-ink-muted">({t.total})</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
