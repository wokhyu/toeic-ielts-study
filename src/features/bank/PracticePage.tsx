import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Mascot } from '../../components/art/Mascot.tsx';
import { FocusHeader } from '../../components/FocusHeader.tsx';
import { buttonClass } from '../../components/styles.ts';
import { Button, Card, EmptyState, ErrorBox, PageSkeleton, ProgressBar } from '../../components/ui.tsx';
import { tagLabel } from '../../content/bank.ts';
import { percent } from '../../lib/streak.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { unwrap } from '../../lib/useAsync.ts';
import { useBank } from './context.ts';
import { idsFrom, loadQuestions, nextRound, type OtQuestion } from './data.ts';
import { PracticeCard } from './PracticeCard.tsx';

const ROUND = 20;
const NONE: ReadonlySet<number> = new Set();

interface Round {
  questions: OtQuestion[];
  /** Questions this sitting has not shown yet, after these. */
  left: number;
}

/** Practice by topic (`chu-de/:topicId`) or by tag (`the/:tag`). Keyed so each one starts fresh. */
export function PracticePage() {
  const params = useParams();
  const tag = params.tag;
  const topicId = tag ? undefined : Number(params.topicId);
  return <Practice key={tag ? `tag:${tag}` : `topic:${topicId}`} tag={tag} topicId={topicId} />;
}

function Practice({ tag, topicId }: { tag?: string; topicId?: number }) {
  const { course, base } = useBank();
  const [round, setRound] = useState<Round | null>(null);
  /** Questions of the rounds before this one. */
  const [shown, setShown] = useState(NONE);
  const [pos, setPos] = useState(0);
  const [tally, setTally] = useState({ right: 0, wrong: 0 });
  const [title, setTitle] = useState(tag ? tagLabel(course, tag) : 'Luyện tập');
  const [error, setError] = useState<string | null>(null);

  // State updates happen only after the request resolves, so this is safe to call from an effect.
  const fetchRound = useCallback(
    (except: ReadonlySet<number>) => {
      const list = async (offset: number) => {
        if (!tag) {
          const args = { p_topic: topicId, p_limit: 50, p_offset: offset };
          return idsFrom(unwrap(await db().rpc('ot_topic_question_ids', args)), 'ot_topic_question_ids');
        }
        // A tag has one page only; its new questions come first.
        if (offset > 0) return [];
        const args = { p_course: course, p_tag: tag, p_limit: 50 };
        return idsFrom(unwrap(await db().rpc('ot_tag_question_ids', args)), 'ot_tag_question_ids');
      };
      return nextRound(list, except, ROUND)
        .then(async ({ ids, left }) => ({ questions: await loadQuestions(ids), left }))
        .then(
          (r) => {
            setRound(r);
            setPos(0);
            setTally({ right: 0, wrong: 0 });
            setError(null);
          },
          (e: unknown) => setError(errorMessage(e)),
        );
    },
    [course, tag, topicId],
  );

  useEffect(() => {
    void fetchRound(NONE);
    if (topicId !== undefined) {
      void db()
        .from('ot_topics')
        .select('name')
        .eq('id', topicId)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.name) setTitle(data.name as string);
        });
    }
  }, [fetchRound, topicId]);

  const load = (except: ReadonlySet<number>) => {
    setShown(except);
    setRound(null);
    setError(null);
    void fetchRound(except);
  };

  const count = round?.questions.length ?? 0;
  const q = round?.questions[pos];

  return (
    <div className="mx-auto max-w-4xl">
      <FocusHeader
        to={base}
        back="danh sách chủ đề"
        title={title}
        aside={
          q && (
            <span className="shrink-0 text-sm font-medium text-ink-soft tabular-nums">
              {pos + 1}/{count} câu
            </span>
          )
        }
      />
      {q && (
        <div className="mb-4">
          <ProgressBar value={percent(pos, count)} label="Tiến độ lượt luyện này" />
        </div>
      )}
      {error ? (
        <ErrorBox message={error} onRetry={() => load(shown)} />
      ) : !round ? (
        <PageSkeleton />
      ) : count === 0 ? (
        <EmptyState
          title="Phần này chưa có câu hỏi"
          action={
            <Link to={base} className={buttonClass('primary')}>
              Chọn chủ đề khác
            </Link>
          }
        >
          Bé Cú đang soạn thêm câu cho phần này.
        </EmptyState>
      ) : q ? (
        <PracticeCard
          key={q.id}
          q={q}
          index={pos + 1}
          follows={pos > 0}
          onNext={() => setPos(pos + 1)}
          onResult={(r) => {
            if (r.is_correct === true) setTally((t) => ({ ...t, right: t.right + 1 }));
            else if (r.is_correct === false) setTally((t) => ({ ...t, wrong: t.wrong + 1 }));
          }}
        />
      ) : (
        <RoundDone
          {...tally}
          total={count}
          base={base}
          moreLabel={round.left > 0 ? `Làm ${Math.min(ROUND, round.left)} câu nữa` : 'Luyện lại từ đầu'}
          onMore={() =>
            load(round.left > 0 ? new Set([...shown, ...round.questions.map((x) => x.id)]) : NONE)
          }
        />
      )}
    </div>
  );
}

/** After a round of questions: how it went, and what to do next. */
function RoundDone({
  right,
  wrong,
  total,
  base,
  moreLabel,
  onMore,
}: {
  right: number;
  wrong: number;
  total: number;
  base: string;
  moreLabel: string;
  onMore(): void;
}) {
  const answered = right + wrong;
  const skipped = total - answered;
  return (
    <Card variant="hero" className="flex flex-col items-center gap-2 !py-8 text-center">
      <Mascot mood={answered > 0 && right >= wrong ? 'cheer' : 'happy'} size={96} decorative />
      <h2 className="mt-1 text-xl font-semibold text-ink">
        {answered > 0 ? `Đúng ${right}/${answered} câu` : 'Hết lượt này rồi'}
      </h2>
      <p className="max-w-md text-sm text-ink-soft">
        {wrong > 0
          ? `${wrong} câu sai sẽ quay lại ở mục Ôn lại sau 1 ngày.`
          : answered > 0
            ? 'Không sai câu nào, giỏi quá!'
            : ''}
        {skipped > 0 && ` Bạn đã bỏ qua ${skipped} câu.`}
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Button onClick={onMore}>{moreLabel}</Button>
        {wrong > 0 && (
          <Link to={`${base}/on-lai?tab=sai`} className={buttonClass('secondary')}>
            Xem câu sai
          </Link>
        )}
        <Link to={base} className={buttonClass('ghost')}>
          Chọn chủ đề khác
        </Link>
      </div>
    </Card>
  );
}
