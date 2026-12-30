import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Dialog } from '../../components/Dialog.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { FocusHeader } from '../../components/FocusHeader.tsx';
import { IconClock, IconPause, IconPlay } from '../../components/icons.tsx';
import { buttonClass } from '../../components/styles.ts';
import { Button, Card, checkClass, EmptyState, ErrorBox, inputClass } from '../../components/ui.tsx';
import type { WritingPrompt } from '../../content/schema.ts';
import { clock, wordCount } from '../../lib/ielts.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { useRoadmap } from '../../pages/roadmap/context.ts';
import { clearDraft, IELTS_BASE, readDraft, saveDraft, writingPrompt } from './data.ts';
import { WritingVisual } from './WritingVisual.tsx';

const HUB = `${IELTS_BASE}/viet-noi?tab=viet`;

/** `viet/:promptId`: write an answer with a timer and word count; the draft stays in this browser. */
export function WritingEditorPage() {
  const { promptId = '' } = useParams();
  const prompt = writingPrompt(promptId);
  if (!prompt) {
    return (
      <EmptyState
        title="Không tìm thấy đề này"
        mood="thinking"
        action={
          <Link to={HUB} className={buttonClass('primary')}>
            Xem các đề Writing
          </Link>
        }
      >
        Đề có thể đã được đổi tên.
      </EmptyState>
    );
  }
  return <Editor key={prompt.id} prompt={prompt} />;
}

function PromptText({ prompt }: { prompt: WritingPrompt }) {
  return (
    <div className="space-y-4">
      <p lang="en" className="leading-relaxed whitespace-pre-line text-ink">
        {prompt.prompt}
      </p>
      {prompt.visuals?.map((v, i) => (
        <WritingVisual key={i} visual={v} />
      ))}
    </div>
  );
}

function Editor({ prompt }: { prompt: WritingPrompt }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const taskId = params.get('nv');
  const { preview } = useRoadmap();
  const { confirm } = useFeedback();
  const [text, setText] = useState(() => readDraft(prompt.id)?.text ?? '');
  const [seconds, setSeconds] = useState(() => readDraft(prompt.id)?.seconds ?? 0);
  const [running, setRunning] = useState(false);
  const [shared, setShared] = useState(true);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The clock runs while the learner is writing in this tab.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    saveDraft(prompt.id, text, seconds);
  }, [prompt.id, seconds, text]);

  const words = wordCount(text);
  const missing = Math.max(prompt.min_words - words, 0);
  const limit = prompt.minutes * 60;
  const over = seconds > limit;

  const submit = async () => {
    const ok = await confirm({
      title: missing > 0 ? `Bài còn thiếu ${missing} từ` : 'Nộp bài?',
      body:
        missing > 0
          ? `Đề cần ít nhất ${prompt.min_words} từ, bài ngắn hơn bị trừ điểm khi thi. Nộp rồi thì không sửa được nữa.`
          : 'Nộp rồi thì không sửa được nữa.',
      confirmLabel: missing > 0 ? 'Vẫn nộp' : 'Nộp bài',
      cancelLabel: 'Viết tiếp',
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await db()
      .from('submissions')
      .insert({
        course_id: 'ielts',
        kind: 'writing',
        prompt_id: prompt.id,
        task_id: taskId,
        text,
        seconds,
        shared,
      })
      .select('id')
      .single();
    setBusy(false);
    if (err) {
      setError(errorMessage(err));
      return;
    }
    clearDraft(prompt.id);
    navigate(`${IELTS_BASE}/bai/${(data as { id: number }).id}`, { replace: true });
  };

  return (
    <>
      <FocusHeader
        to={HUB}
        back="Viết & Nói"
        title={prompt.title_vi}
        note={`Writing Task ${prompt.task}, ${prompt.minutes} phút, ít nhất ${prompt.min_words} từ`}
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
          <h2 className="sr-only">Đề bài</h2>
          <PromptText prompt={prompt} />
        </Card>

        {/* One card on wide screens. On phones the wrapper steps aside, so the bar sticks to the whole page. */}
        <div className="contents lg:block lg:rounded-[var(--radius-card)] lg:bg-surface lg:shadow-soft lg:ring-1 lg:ring-line">
          <div className="flex flex-col rounded-[var(--radius-card)] bg-surface p-4 shadow-soft ring-1 ring-line sm:p-5 lg:pb-3 lg:shadow-none lg:ring-0">
            <div className="mb-2 flex min-h-9 items-center justify-between gap-2">
              <label htmlFor="answer" className="font-semibold text-ink">
                Bài viết
              </label>
              <span className="text-xs text-ink-muted">Nháp tự lưu trên máy này</span>
            </div>
            <textarea
              id="answer"
              lang="en"
              className={`${inputClass} !min-h-[45dvh] !rounded-2xl !p-4 !text-base leading-relaxed lg:!min-h-[calc(100dvh-24rem)]`}
              value={text}
              readOnly={busy}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="sentences"
              onChange={(e) => {
                setText(e.target.value);
                if (!running) setRunning(true);
              }}
              placeholder="Bắt đầu gõ là đồng hồ chạy."
            />
            <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                className={checkClass}
                checked={shared}
                onChange={(e) => setShared(e.target.checked)}
              />
              <span>
                Chia sẻ với bạn cùng khóa để được chấm chéo
                <span className="block text-xs text-ink-muted">Có thể tắt sau trong trang bài nộp.</span>
              </span>
            </label>
            {preview && (
              <p className="mt-2 text-sm text-warn-ink">Đang xem trước nên bài viết không nộp được.</p>
            )}
          </div>
          <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-surface px-4 py-3 lg:mx-0 lg:rounded-b-[var(--radius-card)] lg:px-5">
            {error && (
              <div className="mb-3">
                <ErrorBox message={error} onRetry={() => void submit()} />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                disabled={!running && seconds === 0}
                aria-label={running ? 'Tạm dừng đồng hồ' : 'Chạy đồng hồ'}
                title={running ? 'Tạm dừng đồng hồ' : 'Chạy đồng hồ'}
                className="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-ink-soft transition enabled:hover:bg-line pointer-coarse:h-10 pointer-coarse:w-10"
              >
                {running ? (
                  <IconPause size={16} />
                ) : seconds > 0 ? (
                  <IconPlay size={16} />
                ) : (
                  <IconClock size={16} />
                )}
              </button>
              <p className="mr-auto text-xs leading-snug text-ink-soft tabular-nums sm:text-sm">
                <span className={over ? 'font-medium text-warn-ink' : ''}>
                  {clock(seconds)}/{clock(limit)}
                  {over && <span className="max-sm:sr-only"> quá giờ thi</span>}
                </span>
                <br className="sm:hidden" />{' '}
                <span className={`sm:ml-2 ${missing === 0 ? 'font-medium text-ok-ink' : ''}`}>
                  {words}/{prompt.min_words} từ
                </span>
              </p>
              <Button variant="ghost" className="!px-3 lg:hidden" onClick={() => setReading(true)}>
                Xem đề
              </Button>
              <Button onClick={() => void submit()} disabled={busy || preview || words === 0}>
                {busy ? 'Đang nộp…' : 'Nộp bài'}
              </Button>
            </div>
          </div>
        </div>
      </div>
      <Dialog open={reading} onClose={() => setReading(false)} title="Đề bài">
        <PromptText prompt={prompt} />
      </Dialog>
    </>
  );
}
