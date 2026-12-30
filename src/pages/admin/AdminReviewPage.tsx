import { useCallback, useRef, useState } from 'react';
import { Choice } from '../../components/Choice.tsx';
import { useFeedback } from '../../components/feedback-context.ts';
import { Rich } from '../../components/Rich.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import {
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Field,
  inputClass,
  Notice,
  PageSkeleton,
} from '../../components/ui.tsx';
import { loadQuestions, TYPE_LABEL, type OtQuestion, type QuestionType } from '../../features/bank/data.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';

const PAGE = 10;
const TYPES = ['mcq', 'truefalse', 'short', 'essay'] as const;

/** Questions imported without an answer key ("needs_review"); the admin fills them in. */
export function AdminReviewPage() {
  const [type, setType] = useState<QuestionType>('mcq');
  const [page, setPage] = useState(0);
  const load = useCallback(async () => {
    const res = await db()
      .from('ot_questions')
      .select('id', { count: 'exact' })
      .eq('status', 'needs_review')
      .eq('type', type)
      .order('id')
      .range(page * PAGE, page * PAGE + PAGE - 1);
    const ids = (unwrap(res) as { id: number }[]).map((r) => r.id);
    return { type, page, count: res.count ?? 0, questions: await loadQuestions(ids) };
  }, [type, page]);
  const { data, error, reload } = useAsync(load);
  const summary = useRef<HTMLParagraphElement>(null);
  // Saving one question refreshes the list in place; another type or page starts over.
  const current = data?.type === type && data.page === page ? data : null;
  const pages = Math.max(1, Math.ceil((current?.count ?? 0) / PAGE));

  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm text-ink-soft">
        Các câu này chưa có đáp án nên học viên chưa thấy. Gán đáp án để mở câu, hoặc ẩn hẳn câu bị lỗi.
      </p>
      <Segmented
        label="Dạng câu hỏi"
        value={type}
        onChange={(t) => {
          setType(t);
          setPage(0);
        }}
        options={TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
      />
      {error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !current ? (
        <PageSkeleton />
      ) : current.count === 0 ? (
        <EmptyState title="Hết câu cần duyệt" mood="cheer">
          Mọi câu {TYPE_LABEL[type].toLowerCase()} đều đã có đáp án hoặc đã ẩn.
        </EmptyState>
      ) : (
        <>
          <p ref={summary} tabIndex={-1} className="text-sm text-ink-soft focus:outline-none">
            Còn <b className="text-ink">{current.count}</b> câu
            {pages > 1 && `, trang ${page + 1}/${pages}`}
          </p>
          {current.questions.map((q) => (
            <ReviewItem
              key={q.id}
              q={q}
              onDone={() => {
                // Without its last question this page would be empty.
                if (current.questions.length === 1 && page > 0) setPage(page - 1);
                else reload();
                // This card goes away; the keyboard stays with the list.
                summary.current?.focus({ preventScroll: true });
              }}
            />
          ))}
          {pages > 1 && (
            <div className="flex justify-between gap-2">
              <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
                Trang trước
              </Button>
              <Button variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
                Trang sau
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ReviewItem({ q, onDone }: { q: OtQuestion; onDone(): void }) {
  const { toast } = useFeedback();
  const [mcq, setMcq] = useState('');
  const [tf, setTf] = useState<Record<string, boolean>>({});
  const [short, setShort] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const key =
    q.type === 'mcq'
      ? mcq || null
      : q.type === 'truefalse'
        ? Object.keys(tf).length
          ? tf
          : null
        : q.type === 'short'
          ? short.trim() || null
          : null;
  const ready =
    q.type === 'essay' || (q.type === 'truefalse' ? q.options.every((o) => o.label in tf) : Boolean(key));

  // Some imported files put two questions into one, so the same letter comes up twice.
  const labels = q.options.map((o) => o.label);
  const repeated = [...new Set(labels.filter((l, i) => labels.indexOf(l) !== i))];

  const save = async (status: 'ok' | 'hidden') => {
    setBusy(true);
    setError(null);
    const { error: err } = await db().rpc('ot_admin_set_key', {
      p_question: q.id,
      p_key: key,
      p_status: status,
    });
    if (err) {
      setBusy(false);
      setError(errorMessage(err));
      return;
    }
    toast(status === 'ok' ? `Đã mở câu ${q.id}` : `Đã ẩn câu ${q.id}`);
    onDone();
  };

  return (
    <Card>
      <h2 className="mb-2 text-sm font-medium text-ink-muted">Câu {q.id}</h2>
      <Rich html={q.stem_html} />
      {repeated.length > 0 && (
        <div className="mt-3">
          <Notice>
            Câu này có nhiều ý cùng tên {repeated.join(', ')} nên không chấm riêng từng ý được. Nên ẩn câu.
          </Notice>
        </div>
      )}
      {q.type === 'mcq' && (
        <div role="radiogroup" aria-label={`Đáp án đúng của câu ${q.id}`} className="mt-3 grid gap-2">
          {q.options.map((o, i) => (
            <Choice
              key={i}
              name={`k${q.id}`}
              label={o.label}
              picked={mcq === o.label}
              onPick={() => setMcq(o.label)}
            >
              <Rich html={o.html} />
            </Choice>
          ))}
        </div>
      )}
      {q.type === 'truefalse' && (
        <ul className="mt-3 divide-y divide-line text-sm">
          {q.options.map((o, i) => (
            <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
              <span className="flex min-w-0 flex-1 basis-60 gap-2">
                <b>{o.label}.</b>
                <Rich html={o.html} />
              </span>
              <span className="w-40">
                <Segmented
                  label={`Ý ${o.label}`}
                  value={o.label in tf ? (tf[o.label] ? 'true' : 'false') : ''}
                  onChange={(v) => setTf((s) => ({ ...s, [o.label]: v === 'true' }))}
                  options={[
                    { value: 'true', label: 'Đúng' },
                    { value: 'false', label: 'Sai' },
                  ]}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {q.type === 'short' && (
        <div className="mt-3 max-w-60">
          <Field label="Đáp số">
            <input
              className={inputClass}
              value={short}
              autoComplete="off"
              onChange={(e) => setShort(e.target.value)}
            />
          </Field>
        </div>
      )}
      {error && (
        <div className="mt-3">
          <ErrorBox message={error} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={!ready || busy} onClick={() => void save('ok')}>
          {q.type === 'essay' ? 'Mở câu, không chấm tự động' : 'Lưu đáp án và mở câu'}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => void save('hidden')}>
          Ẩn câu
        </Button>
      </div>
    </Card>
  );
}
