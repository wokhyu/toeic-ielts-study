import { useContext, useId } from 'react';
import { Choice, choiceRing } from '../../components/Choice.tsx';
import { Rich } from '../../components/Rich.tsx';
import { IconBulb, IconCheck, IconX } from '../../components/icons.tsx';
import { Badge, inputClass } from '../../components/ui.tsx';
import { keyText } from '../../lib/bank.ts';
import { BankContext } from './context.ts';
import { TYPE_LABEL, type OtQuestion, type Response, type Reveal } from './data.ts';

/**
 * One question. Editable until `reveal` is set; then it shows the key, what the
 * learner picked and the explanation. The shared passage is drawn by the page.
 */
export function QuestionView({
  q,
  index,
  response,
  onChange,
  reveal,
  disabled,
}: {
  q: OtQuestion;
  index?: number;
  response: Response;
  onChange?: (r: Response) => void;
  reveal?: Reveal | null;
  disabled?: boolean;
}) {
  const course = useContext(BankContext)?.course;
  const id = useId();
  const locked = disabled || Boolean(reveal) || !onChange;
  const key = reveal?.answer_key;
  const explainLabel = course === 'on-tap-11' ? 'Lời giải' : 'Giải thích';
  const blank = response === null || response === '';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {index !== undefined && (
          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-sm font-semibold text-brand-ink">
            Câu {index}
          </span>
        )}
        {course === 'on-tap-11' && <Badge>{TYPE_LABEL[q.type]}</Badge>}
        {reveal && reveal.is_correct === true && (
          <Badge color="green">
            <IconCheck size={13} strokeWidth={3} /> Đúng
          </Badge>
        )}
        {reveal && reveal.is_correct === false && (
          <Badge color="red">
            <IconX size={13} strokeWidth={3} /> {blank ? 'Bỏ trống' : 'Chưa đúng'}
          </Badge>
        )}
        {reveal &&
          reveal.is_correct === false &&
          q.type === 'truefalse' &&
          typeof reveal.score === 'number' && <Badge color="yellow">{reveal.score / 100} điểm</Badge>}
      </div>
      {q.stem_html && (
        <div id={id} className="text-base leading-relaxed">
          <Rich html={q.stem_html} />
        </div>
      )}

      {q.type === 'mcq' && (
        <div
          role="radiogroup"
          aria-labelledby={q.stem_html ? id : undefined}
          aria-label={q.stem_html ? undefined : `Câu ${index ?? ''}`.trim()}
          className="grid gap-2"
        >
          {q.options.map((o, i) => {
            const picked = response === o.label;
            const isKey = typeof key === 'string' && key.toUpperCase() === o.label.toUpperCase();
            return (
              <Choice
                key={i}
                name={`${id}-answer`}
                label={o.label}
                picked={picked}
                disabled={locked}
                tone={!reveal ? 'open' : isKey ? 'right' : picked ? 'wrong' : 'other'}
                onPick={() => onChange?.(o.label)}
              >
                {o.html && <Rich html={o.html} />}
              </Choice>
            );
          })}
        </div>
      )}

      {q.type === 'truefalse' && (
        <div className="grid gap-2">
          {q.options.map((o, i) => {
            const current = (response && typeof response === 'object' ? response : {}) as Record<
              string,
              boolean
            >;
            const want = key && typeof key === 'object' && !Array.isArray(key) ? key[o.label] : undefined;
            return (
              <div
                key={i}
                role="radiogroup"
                aria-labelledby={`${id}-${i}`}
                className="flex flex-col gap-2 rounded-xl bg-surface p-3 text-sm ring-1 ring-line-strong sm:flex-row sm:items-start sm:gap-3"
              >
                <span id={`${id}-${i}`} className="flex min-w-0 flex-1 gap-2 sm:pt-1.5">
                  <b>{o.label})</b>
                  <span className="min-w-0">
                    <Rich html={o.html} />
                  </span>
                </span>
                <span className="flex shrink-0 gap-2">
                  {[true, false].map((v) => {
                    const picked = current[o.label] === v;
                    const isKey = reveal && want === v;
                    return (
                      <label
                        key={String(v)}
                        className={`relative inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full px-4 text-sm font-medium ring-1 transition sm:flex-none pointer-coarse:min-h-11 ${choiceRing} ${
                          reveal
                            ? isKey
                              ? 'bg-ok text-on-solid ring-ok'
                              : picked
                                ? 'bg-bad text-on-solid ring-bad'
                                : 'text-ink-soft ring-line'
                            : picked
                              ? 'bg-brand text-on-solid ring-brand'
                              : `ring-field ${locked ? '' : 'cursor-pointer hover:bg-subtle'}`
                        }`}
                      >
                        <input
                          type="radio"
                          name={`${id}-${i}-answer`}
                          className="absolute inset-0 cursor-[inherit] opacity-0"
                          checked={picked}
                          disabled={locked}
                          onChange={() => onChange?.({ ...current, [o.label]: v })}
                        />
                        {isKey && <IconCheck size={13} strokeWidth={3} />}
                        {reveal && picked && !isKey && <IconX size={13} strokeWidth={3} />}
                        {v ? 'Đúng' : 'Sai'}
                        {isKey && <span className="sr-only"> (đáp án)</span>}
                        {reveal && picked && <span className="sr-only"> (bạn chọn)</span>}
                      </label>
                    );
                  })}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {q.type === 'short' && (
        <div className="flex flex-wrap items-center gap-3">
          {/* As in the real test, nothing corrects or completes what is typed. */}
          <input
            className={`${inputClass} max-w-72`}
            aria-label="Câu trả lời"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            disabled={locked}
            value={typeof response === 'string' ? response : ''}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={course === 'on-tap-11' ? 'Nhập đáp số' : 'Nhập câu trả lời'}
          />
          {reveal && keyText(key ?? null) && (
            <span className="text-sm">
              Đáp án: <b>{keyText(key ?? null)}</b>
            </span>
          )}
        </div>
      )}

      {q.type === 'essay' && !reveal && (
        <p className="text-sm text-ink-muted">
          Câu tự luận không chấm tự động. Làm ra giấy rồi bấm xem lời giải.
        </p>
      )}

      {reveal && reveal.solution_html && (
        <details
          className={`rounded-xl p-3.5 text-sm ring-1 ${
            reveal.is_correct === false ? 'animate-rise bg-butter-soft ring-butter/50' : 'bg-subtle ring-line'
          }`}
          open={reveal.is_correct === false || q.type === 'essay' || course !== 'on-tap-11'}
        >
          <summary className="cursor-pointer font-medium text-ink">
            <IconBulb size={16} className="mr-1 inline align-[-3px]" /> {explainLabel}
          </summary>
          <div className="mt-2 leading-relaxed">
            <Rich html={reveal.solution_html} />
          </div>
        </details>
      )}
    </div>
  );
}
