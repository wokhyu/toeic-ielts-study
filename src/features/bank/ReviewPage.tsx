import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useFeedback } from '../../components/feedback-context.ts';
import { IconBookmark } from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { buttonClass } from '../../components/styles.ts';
import { Button, Card, EmptyState, ErrorBox, PageSkeleton } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth-context.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import type { CourseId } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { useBank } from './context.ts';
import { idsFrom, loadQuestions, type OtQuestion, type Reveal } from './data.ts';
import { PracticeCard } from './PracticeCard.tsx';
import { QuestionView } from './QuestionView.tsx';
import { StimulusView } from './StimulusView.tsx';

const TABS = [
  { value: 'den-han', label: 'Đến hạn' },
  { value: 'sai', label: 'Từng sai' },
  { value: 'danh-dau', label: 'Đánh dấu' },
] as const;
type Tab = (typeof TABS)[number]['value'];

export function ReviewPage() {
  const { course } = useBank();
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'den-han';

  return (
    <div className="space-y-4">
      <Segmented
        label="Ôn câu nào"
        value={tab}
        onChange={(t) => setParams(t === 'den-han' ? {} : { tab: t }, { replace: true })}
        options={[...TABS]}
      />
      {tab === 'den-han' ? <DueQueue course={course} /> : <SavedList key={tab} tab={tab} course={course} />}
    </div>
  );
}

/** Questions answered wrongly before, or bookmarked, to read through again. */
function SavedList({ tab, course }: { tab: Exclude<Tab, 'den-han'>; course: CourseId }) {
  const { session } = useAuth();
  const { toast } = useFeedback();
  const { base } = useBank();
  const [reveals, setReveals] = useState<Record<number, Reveal>>({});
  const [removed, setRemoved] = useState<ReadonlySet<number>>(new Set());

  const load = useCallback(async () => {
    if (tab === 'sai') {
      const res = await db().rpc('ot_wrong_question_ids', { p_limit: 50, p_course: course });
      return loadQuestions(idsFrom(unwrap(res), 'ot_wrong_question_ids'));
    }
    const rows = unwrap(
      await db()
        .from('ot_bookmarks')
        .select('question_id, ot_questions!inner(course_id)')
        .eq('user_id', session?.user.id ?? '')
        .eq('ot_questions.course_id', course)
        .order('created_at', { ascending: false })
        .limit(50),
    ) as { question_id: number }[];
    return loadQuestions(rows.map((r) => r.question_id));
  }, [tab, session, course]);
  const { data, loading, error, reload } = useAsync(load);

  const reveal = async (id: number) => {
    const { data: r, error: err } = await db().rpc('ot_reveal', { p_question: id });
    if (!err) setReveals((m) => ({ ...m, [id]: r as Reveal }));
    else
      toast(
        /answer the question first/.test(err.message)
          ? 'Làm câu này trước rồi mới xem đáp án'
          : errorMessage(err),
        { tone: 'error' },
      );
  };

  const toggleBookmark = async (id: number) => {
    const { data: on, error: err } = await db().rpc('ot_toggle_bookmark', { p_question: id });
    if (err) {
      toast(`Chưa đổi được. ${errorMessage(err)}`, { tone: 'error' });
      return;
    }
    setRemoved((set) => {
      const next = new Set(set);
      if (on) next.delete(id);
      else next.add(id);
      return next;
    });
    if (!on)
      toast('Đã bỏ đánh dấu', {
        action: { label: 'Hoàn tác', onClick: () => void toggleBookmark(id) },
      });
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const questions = (data ?? []).filter((q) => !removed.has(q.id));
  if (questions.length === 0) {
    return (
      <EmptyState
        title={tab === 'sai' ? 'Chưa có câu nào làm sai' : 'Chưa đánh dấu câu nào'}
        mood={tab === 'sai' ? 'cheer' : 'happy'}
        action={
          <Link to={base} className={buttonClass('primary')}>
            Luyện tập
          </Link>
        }
      >
        {tab === 'sai'
          ? 'Làm sai câu nào, câu đó sẽ hiện ở đây để bạn ôn lại.'
          : 'Khi luyện tập, bấm hình dấu trang để lưu câu hay hoặc câu khó.'}
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      {questions.map((q, i) => (
        <Card key={q.id}>
          <div className={q.stimulus?.kind === 'passage' ? 'grid gap-4 md:grid-cols-2' : 'space-y-4'}>
            {q.stimulus && <StimulusView stimulus={q.stimulus} showTranscript={Boolean(reveals[q.id])} />}
            <div>
              <QuestionView q={q} index={i + 1} response={null} reveal={reveals[q.id] ?? null} />
              <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
                {!reveals[q.id] && (
                  <Button variant="secondary" onClick={() => void reveal(q.id)}>
                    Xem đáp án và giải thích
                  </Button>
                )}
                {tab === 'danh-dau' && (
                  <Button variant="ghost" onClick={() => void toggleBookmark(q.id)}>
                    <IconBookmark size={16} filled /> Bỏ đánh dấu
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

/** Due questions loaded in one go; the rest follow after them. */
const DUE_AT_ONCE = 30;

/**
 * Missed questions due today: answer each again (counted as review, which moves
 * it to 3 then 7 days, and off the list after three correct answers in a row),
 * or mark it "Đã hiểu" to drop it without answering.
 */
function DueQueue({ course }: { course: CourseId }) {
  const { base } = useBank();
  const { toast } = useFeedback();
  const [pos, setPos] = useState(0);
  const load = useCallback(async () => {
    const res = await db().rpc('ot_due_review_ids', { p_course: course, p_limit: DUE_AT_ONCE });
    return loadQuestions(idsFrom(unwrap(res), 'ot_due_review_ids'));
  }, [course]);
  const { data, loading, error, reload } = useAsync(load);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const queue: OtQuestion[] = data ?? [];
  const q = queue[pos];
  if (!q) {
    // A full list may have left some out. The answered ones are no longer due.
    const more = queue.length === DUE_AT_ONCE;
    return (
      <EmptyState
        title={
          more
            ? `Xong ${DUE_AT_ONCE} câu!`
            : queue.length > 0
              ? 'Xong lượt ôn hôm nay!'
              : 'Hôm nay không có câu nào đến hạn'
        }
        mood="cheer"
        action={
          more ? (
            <Button
              onClick={() => {
                setPos(0);
                reload();
              }}
            >
              Ôn tiếp
            </Button>
          ) : (
            <Link to={base} className={buttonClass('primary')}>
              Luyện câu mới
            </Link>
          )
        }
      >
        Câu làm sai sẽ quay lại sau 1 ngày, rồi 3 và 7 ngày. Đúng 3 lần liền là câu đó ra khỏi danh sách.
      </EmptyState>
    );
  }

  const dismiss = async () => {
    const { error: err } = await db().rpc('ot_dismiss_review', { p_question: q.id });
    if (err) {
      toast(`Chưa bỏ được câu này. ${errorMessage(err)}`, { tone: 'error' });
      return;
    }
    toast('Câu này ra khỏi danh sách ôn');
    setPos((p) => p + 1);
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">
        Câu {pos + 1}/{queue.length} đến hạn ôn hôm nay
      </p>
      <PracticeCard
        key={q.id}
        q={q}
        index={pos + 1}
        mode="review"
        follows={pos > 0}
        onNext={() => setPos((p) => p + 1)}
        extra={
          <Button
            variant="ghost"
            className="!px-2.5 min-[24rem]:!px-3"
            onClick={() => void dismiss()}
            title="Bỏ câu này khỏi danh sách ôn"
          >
            Đã hiểu
          </Button>
        }
      />
    </div>
  );
}
