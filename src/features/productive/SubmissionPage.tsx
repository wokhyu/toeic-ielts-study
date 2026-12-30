import { useCallback, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Confetti } from '../../components/effects.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { FocusHeader } from '../../components/FocusHeader.tsx';
import { IconChevronDown } from '../../components/icons.tsx';
import { buttonClass } from '../../components/styles.ts';
import {
  Badge,
  Button,
  Card,
  checkClass,
  EmptyState,
  ErrorBox,
  InfoHint,
  inputClass,
  PageSkeleton,
  selectClass,
} from '../../components/ui.tsx';
import { BAND_GUIDE, SPEAKING_CRITERIA, writingCriteria, type Criterion } from '../../content/rubrics.ts';
import type { WritingPrompt } from '../../content/schema.ts';
import { useAuth } from '../../lib/auth-context.ts';
import { formatDateVN, toDateVN } from '../../lib/dates.ts';
import { clock, formatBand, ieltsRound } from '../../lib/ielts.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { useFocusWhen } from '../../lib/useFocusWhen.ts';
import {
  IELTS_BASE,
  listSubmissions,
  loadReviews,
  promptTitle,
  speakingSet,
  testPart,
  writingPrompt,
  type PeerReview,
  type Submission,
} from './data.ts';
import { AiFeedback } from './AiFeedback.tsx';
import { WritingVisual } from './WritingVisual.tsx';

/** `bai/:submissionId`: the work itself, its peer reviews, and the review form for classmates. */
export function SubmissionPage() {
  const id = Number(useParams().submissionId);
  const [params] = useSearchParams();
  const reviewTask = params.get('nv');
  const { session } = useAuth();
  const { toast } = useFeedback();
  const me = session?.user.id;
  const [sent, setSent] = useState(0);

  const load = useCallback(async () => {
    const [submission, summary, reviews] = await Promise.all([
      db().from('submissions').select('*').eq('id', id).maybeSingle(),
      listSubmissions('all', id),
      loadReviews(id),
    ]);
    const row = unwrap(submission) as Submission | null;
    if (!row) return null;
    const urls =
      row.kind === 'speaking' && row.audio.length > 0
        ? ((
            unwrap(
              await db()
                .storage.from('speaking')
                .createSignedUrls(
                  row.audio.map((a) => a.path),
                  3600,
                ),
            ) as { signedUrl: string | null }[]
          ).map((u) => u.signedUrl) ?? [])
        : [];
    return { row, author: summary[0]?.author ?? '', reviews, urls };
  }, [id]);
  const { data, loading, error, reload } = useAsync(load);

  // A refresh after sharing or reviewing keeps the page in place.
  if (loading && data?.row.id !== id) return <PageSkeleton />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) {
    return (
      <EmptyState
        title="Không xem được bài này"
        action={
          <Link to={`${IELTS_BASE}/viet-noi`} className={buttonClass('primary')}>
            Về trang Viết & Nói
          </Link>
        }
      >
        Bài không tồn tại, hoặc chủ bài chưa chia sẻ với bạn cùng khóa.
      </EmptyState>
    );
  }

  const { row, author, reviews, urls } = data;
  const mine = row.user_id === me;
  const reviewed = reviews.some((r) => r.reviewer_id === me);
  const prompt = row.kind === 'writing' ? writingPrompt(row.prompt_id) : undefined;
  const criteria = row.kind === 'writing' ? writingCriteria(prompt?.task ?? 2) : SPEAKING_CRITERIA;
  const canReview = !mine && row.shared && !reviewed;

  return (
    <>
      <FocusHeader
        to={`${IELTS_BASE}/viet-noi?tab=${mine ? 'cua-toi' : 'cham-cheo'}`}
        back="Viết & Nói"
        title={promptTitle(row.kind, row.prompt_id)}
        note={`${testPart(row.kind, row.prompt_id)}, ${mine ? 'bài của bạn' : `bài của ${author}`}, nộp ngày ${formatDateVN(toDateVN(row.created_at))}`}
      />
      <div className="relative grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Confetti fire={sent} />
        <div className="space-y-4">
          <Card className="space-y-4">
            {prompt && <PromptDetails prompt={prompt} />}
            {row.kind === 'writing' ? <Essay row={row} /> : <Recordings row={row} urls={urls} />}
          </Card>
          {mine && row.kind === 'writing' && <AiFeedback submissionId={row.id} task={prompt?.task ?? 2} />}
        </div>

        <div className="space-y-4">
          {mine && <Sharing row={row} onChanged={reload} />}
          {canReview && (
            <ReviewForm
              submissionId={row.id}
              criteria={criteria}
              taskId={reviewTask}
              onDone={() => {
                setSent((n) => n + 1);
                toast(`Đã gửi nhận xét cho ${author}`);
                reload();
              }}
            />
          )}
          <Reviews reviews={reviews} criteria={criteria} me={me} mine={mine} shared={row.shared} />
        </div>
      </div>
    </>
  );
}

function PromptDetails({ prompt }: { prompt: WritingPrompt }) {
  return (
    <details className="group rounded-2xl bg-subtle text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 font-medium text-ink [&::-webkit-details-marker]:hidden">
        Đề bài
        <IconChevronDown className="text-ink-muted transition group-open:rotate-180" />
      </summary>
      <div className="space-y-4 px-4 pb-4">
        <p lang="en" className="whitespace-pre-line text-ink">
          {prompt.prompt}
        </p>
        {prompt.visuals?.map((v, i) => (
          <WritingVisual key={i} visual={v} />
        ))}
      </div>
    </details>
  );
}

function Essay({ row }: { row: Submission }) {
  return (
    <div>
      <p lang="en" className="max-w-prose leading-relaxed whitespace-pre-wrap text-ink">
        {row.text}
      </p>
      <p className="mt-4 text-xs text-ink-muted tabular-nums">
        {row.word_count} từ{row.seconds ? `, viết trong ${clock(row.seconds)}` : ''}
      </p>
    </div>
  );
}

function Recordings({ row, urls }: { row: Submission; urls: (string | null)[] }) {
  const set = speakingSet(row.prompt_id);
  if (row.audio.length === 0) {
    return <p className="text-sm text-ink-soft">Bài này chưa có bản ghi nào.</p>;
  }
  return (
    <ol className="space-y-5">
      {row.audio.map((a, i) => {
        const question = a.part === 2 && set ? set.part2.cue : a.question;
        return (
          <li key={a.path}>
            <p className="flex items-start gap-2 text-sm text-ink">
              <Badge>Part {a.part}</Badge>
              <span lang="en">{question}</span>
            </p>
            {urls[i] ? (
              <audio
                controls
                preload="none"
                src={urls[i] ?? undefined}
                aria-label={`Bản ghi: ${question}`}
                className="mt-2 h-11 w-full max-w-md"
              />
            ) : (
              <p className="mt-1 text-xs text-bad-ink">Không tải được bản ghi này.</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Sharing({ row, onChanged }: { row: Submission; onChanged(): void }) {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const change = async (shared: boolean) => {
    setBusy(true);
    const { error } = await db().from('submissions').update({ shared }).eq('id', row.id);
    setBusy(false);
    if (error) {
      toast(`Chưa lưu được. ${errorMessage(error)}`, { tone: 'error' });
      return;
    }
    toast(shared ? 'Đã chia sẻ với bạn cùng khóa' : 'Đã tắt chia sẻ');
    onChanged();
  };
  return (
    <Card>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox"
          className={checkClass}
          checked={row.shared}
          disabled={busy}
          onChange={(e) => void change(e.target.checked)}
        />
        <span>
          <span className="font-medium text-ink">Chia sẻ để được chấm chéo</span>
          <span className="mt-0.5 block text-ink-soft">
            {row.shared
              ? 'Bạn cùng khóa đang thấy bài này trong mục Chấm chéo.'
              : 'Chỉ mình bạn xem được bài này.'}
          </span>
        </span>
      </label>
    </Card>
  );
}

function Reviews({
  reviews,
  criteria,
  me,
  mine,
  shared,
}: {
  reviews: PeerReview[];
  criteria: Criterion[];
  me: string | undefined;
  mine: boolean;
  shared: boolean;
}) {
  // The form goes away once it is sent; the review then stands under this heading.
  const heading = useFocusWhen<HTMLHeadingElement>(reviews.some((r) => r.reviewer_id === me));
  // With one review its own band says it all.
  const overall =
    reviews.length > 1
      ? ieltsRound(reviews.reduce((s, r) => s + Number(r.overall), 0) / reviews.length)
      : null;
  return (
    <Card>
      <h2
        ref={heading}
        tabIndex={-1}
        className="flex items-baseline justify-between gap-2 font-semibold text-ink focus:outline-none"
      >
        Bạn cùng khóa nhận xét
        {overall !== null && (
          <span className="shrink-0 text-sm font-normal text-ink-soft">
            Trung bình <b className="text-lg text-ink tabular-nums">{formatBand(overall)}</b>
          </span>
        )}
      </h2>
      {reviews.length === 0 ? (
        <p className="mt-1 text-sm text-ink-soft">
          {!mine
            ? 'Chưa có ai chấm bài này.'
            : shared
              ? 'Chưa có ai chấm. Rủ một bạn vào mục Chấm chéo nhé.'
              : 'Bật chia sẻ ở trên để bạn cùng khóa chấm được.'}
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {reviews.map((r) => (
            <li key={r.id} className="space-y-2 py-3 last:pb-0">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium text-ink">{r.reviewer_id === me ? 'Bạn' : r.reviewer}</span>
                  <span className="ml-2 text-xs text-ink-muted">{formatDateVN(toDateVN(r.created_at))}</span>
                </span>
                <Badge color="blue">Band {formatBand(r.overall)}</Badge>
              </div>
              <p className="text-sm whitespace-pre-wrap text-ink">{r.comment}</p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-ink-soft">
                {criteria.map((c) => (
                  <div key={c.code} className="flex justify-between gap-2">
                    <dt className="truncate">{c.name_vi}</dt>
                    <dd className="font-medium text-ink tabular-nums">{formatBand(r.scores[c.code])}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const BANDS = Array.from({ length: 17 }, (_, i) => 1 + i * 0.5);
const MIN_COMMENT = 10;

function ReviewForm({
  submissionId,
  criteria,
  taskId,
  onDone,
}: {
  submissionId: number;
  criteria: Criterion[];
  taskId: string | null;
  onDone(): void;
}) {
  const [scores, setScores] = useState<Record<string, number>>({});
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scored = criteria.filter((c) => scores[c.code] !== undefined).length;
  const complete = scored === criteria.length && comment.trim().length >= MIN_COMMENT;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const { error: err } = await db()
      .from('peer_reviews')
      .insert({ submission_id: submissionId, scores, comment: comment.trim(), task_id: taskId });
    setBusy(false);
    if (err) setError(errorMessage(err));
    else onDone();
  };

  return (
    <Card>
      <h2 className="flex items-center gap-2 font-semibold text-ink">
        Chấm bài này
        <InfoHint label="thang band">
          <span className="block space-y-1">
            {BAND_GUIDE.map((g) => (
              <span key={g.band} className="block">
                <b>Band {g.band}:</b> {g.text}
              </span>
            ))}
          </span>
        </InfoHint>
      </h2>
      <div className="mt-2 divide-y divide-line">
        {criteria.map((c) => (
          <label key={c.code} className="flex items-start gap-3 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-ink">{c.name_vi}</span>
              <span lang="en" className="block text-xs text-ink-muted">
                {c.name}
              </span>
              <span className="mt-1 block text-xs text-ink-soft">{c.hint}</span>
            </span>
            <select
              className={`${selectClass} w-24 shrink-0`}
              value={scores[c.code] ?? ''}
              onChange={(e) => setScores((s) => ({ ...s, [c.code]: Number(e.target.value) }))}
            >
              <option value="" disabled>
                Band
              </option>
              {BANDS.map((b) => (
                <option key={b} value={b}>
                  {b.toFixed(1)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <label className="mt-2 block">
        <span className="mb-1 block text-sm font-medium text-ink">Nhận xét</span>
        <textarea
          className={`${inputClass} min-h-28`}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Một điểm làm tốt, một điểm nên sửa, kèm ví dụ trong bài."
        />
      </label>
      {error && (
        <div className="mt-3">
          <ErrorBox message={error} />
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {complete ? (
            <>
              Band tổng{' '}
              <b className="text-ink tabular-nums">
                {formatBand(ieltsRound(criteria.reduce((s, c) => s + scores[c.code], 0) / criteria.length))}
              </b>
            </>
          ) : scored < criteria.length ? (
            `Đã chọn ${scored}/${criteria.length} band`
          ) : (
            'Viết thêm vài chữ nhận xét'
          )}
        </p>
        <Button onClick={() => void submit()} disabled={!complete || busy}>
          {busy ? 'Đang gửi…' : 'Gửi nhận xét'}
        </Button>
      </div>
    </Card>
  );
}
