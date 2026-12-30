import { Fragment, useCallback, useMemo, useState } from 'react';
import { Rich } from '../../components/Rich.tsx';
import { IconCheck, IconChevronDown, IconDownload } from '../../components/icons.tsx';
import {
  Badge,
  Button,
  Card,
  checkClass,
  EmptyState,
  ErrorBox,
  InfoHint,
  PageSkeleton,
  selectClass,
  Skeleton,
} from '../../components/ui.tsx';
import { tagLabel } from '../../content/bank.ts';
import { loadQuestions, type OtQuestion } from '../../features/bank/data.ts';
import { downloadCsv, toCsv, type CsvColumn } from '../../lib/csv.ts';
import { formatDuration } from '../../lib/stats.ts';
import { db } from '../../lib/supabase.ts';
import type { CourseId } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { todayVN } from '../../lib/dates.ts';
import { CourseSwitch } from './CourseSwitch.tsx';
import { useAdminCourse } from './useAdminCourse.ts';

interface ItemRow {
  question_id: number;
  ext_id: string | null;
  chapter: string | null;
  topic: string | null;
  tags: string[] | null;
  type: string;
  n: number;
  correct: number;
  p: number;
  r_pb: number | null;
  median_time_ms: number | null;
  options: Record<string, number>;
  answer_key: unknown;
  flags: string[];
}

const MIN_N = 10;

const FLAG: Record<string, { label: string; color: 'yellow' | 'red' | 'blue' | 'coral' }> = {
  too_easy: { label: 'Quá dễ', color: 'blue' },
  too_hard: { label: 'Quá khó', color: 'yellow' },
  negative_discrimination: { label: 'Phân biệt ngược', color: 'red' },
  unused_distractor: { label: 'Phương án thừa', color: 'coral' },
};

type SortKey = 'flags' | 'p' | 'r_pb' | 'n';

/** Rows shown at first and added by each "Xem thêm". */
const STEP = 30;

export function AdminItemsPage() {
  const [courseParam, setCourse] = useAdminCourse(false);
  const course: CourseId = courseParam ?? 'toeic';
  const [chapter, setChapter] = useState('');
  const [tag, setTag] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('flags');
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(STEP);

  const load = useCallback(
    async () =>
      unwrap(await db().rpc('admin_item_analysis', { p_course: course, p_min: MIN_N })) as ItemRow[],
    [course],
  );
  const { data, loading, error, reload } = useAsync(load);
  const all = useMemo(() => data ?? [], [data]);
  const chapters = [...new Set(all.map((r) => r.chapter).filter(Boolean))] as string[];
  const tags = [...new Set(all.flatMap((r) => r.tags ?? []))].sort();

  const rows = useMemo(() => {
    const list = all.filter(
      (r) =>
        (!chapter || r.chapter === chapter) &&
        (!tag || (r.tags ?? []).includes(tag)) &&
        (!flaggedOnly || r.flags.length > 0),
    );
    const cmp: Record<SortKey, (a: ItemRow, b: ItemRow) => number> = {
      flags: (a, b) => b.flags.length - a.flags.length || b.n - a.n,
      p: (a, b) => a.p - b.p,
      r_pb: (a, b) => (a.r_pb ?? 2) - (b.r_pb ?? 2),
      n: (a, b) => b.n - a.n,
    };
    return list.sort(cmp[sort]);
  }, [all, chapter, tag, flaggedOnly, sort]);

  const enough = all.filter((r) => r.n >= MIN_N).length;
  const flagged = all.filter((r) => r.flags.length > 0).length;

  const exportCsv = () => {
    const columns: CsvColumn<ItemRow>[] = [
      { label: 'Mã câu', value: (r) => r.ext_id ?? r.question_id },
      { label: 'Phần', value: (r) => r.chapter },
      { label: 'Chủ đề', value: (r) => r.topic },
      { label: 'Chủ điểm', value: (r) => (r.tags ?? []).map((t) => tagLabel(course, t)).join('; ') },
      { label: 'Số người làm (lần đầu)', value: (r) => r.n },
      { label: 'Số người đúng', value: (r) => r.correct },
      { label: 'Độ khó p', value: (r) => r.p },
      { label: 'Độ phân biệt r', value: (r) => r.r_pb },
      {
        label: 'Thời gian trung vị (giây)',
        value: (r) => (r.median_time_ms ? r.median_time_ms / 1000 : null),
      },
      {
        label: 'Phân bố lựa chọn',
        value: (r) =>
          Object.entries(r.options)
            .sort()
            .map(([k, v]) => `${k}:${v}`)
            .join(' '),
      },
      { label: 'Nên xem lại vì', value: (r) => r.flags.map((f) => FLAG[f]?.label ?? f).join('; ') },
    ];
    downloadCsv(`chat-luong-cau-hoi-${course}-${todayVN()}.csv`, toCsv(rows, columns));
  };

  const toggle = (id: number) => setOpen((o) => (o === id ? null : id));

  return (
    <div className="space-y-4">
      <CourseSwitch
        value={course}
        onChange={(c) => {
          setCourse(c);
          setChapter('');
          setTag('');
          setOpen(null);
        }}
      />

      {loading ? (
        <PageSkeleton rows={5} />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : all.length === 0 ? (
        <EmptyState title="Chưa có ai làm câu nào của khóa này">
          Số liệu sẽ có sau khi học viên luyện tập hoặc làm bài thi trên web.
        </EmptyState>
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            {enough > 0 ? (
              <>
                <b className="text-ink">{flagged}</b> câu nên xem lại, trong {enough} câu đủ {MIN_N} người
                làm.
              </>
            ) : (
              `${all.length} câu đã có người làm, chưa câu nào đủ ${MIN_N} người để đánh giá.`
            )}{' '}
            <InfoHint label="cách tính">
              Theo lý thuyết trắc nghiệm cổ điển, chỉ tính lần trả lời đầu tiên của mỗi học viên (các lần sau
              là luyện lại nên dễ hơn), không tính tài khoản quản trị. Câu dưới {MIN_N} người làm thì chưa gắn
              cờ.
            </InfoHint>
          </p>

          <div className="grid grid-cols-2 items-center gap-2 text-sm sm:flex sm:flex-wrap">
            <select
              className={`${selectClass} min-w-0 max-sm:only:col-span-2 sm:max-w-56`}
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              aria-label="Lọc theo phần"
            >
              <option value="">Mọi phần</option>
              {chapters.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {tags.length > 0 && (
              <select
                className={`${selectClass} min-w-0 sm:max-w-56`}
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                aria-label="Lọc theo chủ điểm"
              >
                <option value="">Mọi chủ điểm</option>
                {tags.map((t) => (
                  <option key={t} value={t}>
                    {tagLabel(course, t)}
                  </option>
                ))}
              </select>
            )}
            <label className="flex min-h-10 cursor-pointer items-center gap-2 px-1 text-ink max-sm:order-last max-sm:col-span-2">
              <input
                type="checkbox"
                className={checkClass}
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
              />
              Chỉ câu nên xem lại
            </label>
            <div className="flex flex-1 items-center gap-2 max-sm:col-span-2 sm:justify-end">
              <select
                className={`${selectClass} min-w-0 flex-1 sm:flex-none`}
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="Sắp xếp theo"
              >
                <option value="flags">Nên xem lại trước</option>
                <option value="p">Khó nhất trước</option>
                <option value="r_pb">Phân biệt kém nhất trước</option>
                <option value="n">Nhiều người làm nhất</option>
              </select>
              <Button variant="secondary" size="sm" onClick={exportCsv} disabled={rows.length === 0}>
                <IconDownload size={16} /> CSV
              </Button>
            </div>
          </div>

          {rows.length === 0 ? (
            <Card>
              <p className="text-sm text-ink-soft">Không có câu nào khớp với bộ lọc.</p>
            </Card>
          ) : (
            <>
              <ItemList rows={rows.slice(0, shown)} open={open} onToggle={toggle} />
              <ItemTable rows={rows.slice(0, shown)} open={open} onToggle={toggle} />
              {rows.length > shown && (
                <Button variant="secondary" className="w-full" onClick={() => setShown((n) => n + STEP)}>
                  Xem thêm {Math.min(STEP, rows.length - shown)} câu, còn {rows.length - shown}
                </Button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

interface RowsProps {
  rows: ItemRow[];
  /** The question whose details are shown. */
  open: number | null;
  onToggle(id: number): void;
}

const decimal = (n: number) => n.toFixed(2).replace('.', ',');
const itemName = (r: ItemRow) => r.ext_id ?? `Câu ${r.question_id}`;
const itemPlace = (r: ItemRow) => [r.chapter, r.topic].filter(Boolean).join(', ');

function Flags({ flags }: { flags: string[] }) {
  return flags.map((f) => (
    <Badge key={f} color={FLAG[f]?.color ?? 'gray'}>
      {FLAG[f]?.label ?? f}
    </Badge>
  ));
}

/** Phones and tablets: one row per question, opening in place. */
function ItemList({ rows, open, onToggle }: RowsProps) {
  return (
    <Card className="overflow-hidden !p-0 lg:hidden">
      <ul className="divide-y divide-line text-sm">
        {rows.map((r) => {
          const isOpen = open === r.question_id;
          return (
            <li key={r.question_id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => onToggle(r.question_id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-subtle"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-0.5 font-medium text-ink">{itemName(r)}</span>
                    <Flags flags={r.flags} />
                  </span>
                  <span className="block text-xs text-ink-muted">{itemPlace(r)}</span>
                  <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-soft tabular-nums">
                    <span>{r.n} người làm</span>
                    <span>đúng {Math.round(r.p * 100)}%</span>
                    {r.r_pb !== null && <span>phân biệt {decimal(r.r_pb)}</span>}
                  </span>
                </span>
                <IconChevronDown
                  className={`shrink-0 text-ink-muted transition ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && (
                <div className="bg-subtle p-4">
                  <ItemDetail row={r} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function ItemTable({ rows, open, onToggle }: RowsProps) {
  return (
    <Card className="hidden !px-3 !py-2 lg:block">
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-ink-muted">
          <tr>
            <th className="p-2 font-medium">Câu</th>
            <th className="p-2 text-right font-medium">Người làm</th>
            <th className="p-2 font-medium">
              Độ khó p{' '}
              <InfoHint label="độ khó p">
                Tỉ lệ người làm đúng ngay lần đầu. Từ 0,2 đến 0,9 là vùng tốt cho luyện tập. Trên 0,9 gần như
                ai cũng đúng (quá dễ), dưới 0,2 gần như ai cũng sai (quá khó, hoặc đáp án hay đề có vấn đề).
              </InfoHint>
            </th>
            <th className="p-2 text-right font-medium">
              Phân biệt r{' '}
              <InfoHint label="độ phân biệt">
                Người làm đúng câu này có giỏi hơn ở các câu khác không (tương quan điểm nhị phân đã hiệu
                chỉnh). Từ 0,2 trở lên là tốt, gần 0 là câu không phân biệt được trình độ. Số âm nghĩa là
                người giỏi lại hay sai, nên xem lại đáp án hoặc cách hỏi.
              </InfoHint>
            </th>
            <th className="p-2 text-right font-medium">Thời gian</th>
            <th className="p-2 font-medium">
              Lựa chọn{' '}
              <InfoHint label="số người chọn từng phương án">
                Tính ở lần trả lời đầu, phương án đúng có dấu tích. Phương án sai mà không ai chọn là phương
                án thừa, nên thay bằng lựa chọn hợp lý hơn.
              </InfoHint>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isOpen = open === r.question_id;
            return (
              <Fragment key={r.question_id}>
                <tr
                  className={`cursor-pointer border-t border-line align-middle hover:bg-subtle ${isOpen ? 'bg-subtle' : ''}`}
                  onClick={() => onToggle(r.question_id)}
                >
                  <td className="p-2">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        className="mr-0.5 inline-flex items-center gap-1 text-left font-medium text-brand-ink hover:underline"
                        aria-expanded={isOpen}
                      >
                        <IconChevronDown
                          size={14}
                          className={`shrink-0 transition ${isOpen ? '' : '-rotate-90'}`}
                        />
                        {itemName(r)}
                      </button>
                      <Flags flags={r.flags} />
                    </span>
                    <span className="block pl-[18px] text-xs text-ink-muted">{itemPlace(r)}</span>
                  </td>
                  <td className="p-2 text-right tabular-nums">
                    {r.n}
                    {r.n < MIN_N && <span className="block text-xs text-ink-muted">chưa đủ</span>}
                  </td>
                  <td className="p-2">
                    <span className="flex items-center gap-2">
                      <span className="w-9 text-right tabular-nums">{decimal(r.p)}</span>
                      <span className="relative h-2 w-16 rounded-full bg-muted">
                        <span
                          className="absolute inset-y-0 left-0 rounded-full bg-brand"
                          style={{ width: `${r.p * 100}%` }}
                        />
                      </span>
                    </span>
                  </td>
                  <td
                    className={`p-2 text-right tabular-nums ${r.r_pb !== null && r.r_pb < 0 && r.n >= MIN_N ? 'font-semibold text-bad-ink' : ''}`}
                  >
                    {r.r_pb === null ? '–' : decimal(r.r_pb)}
                  </td>
                  <td className="p-2 text-right whitespace-nowrap">{formatDuration(r.median_time_ms)}</td>
                  <td className="p-2">
                    <OptionCounts row={r} />
                  </td>
                </tr>
                {isOpen && (
                  <tr className="bg-subtle">
                    <td colSpan={6} className="p-3">
                      <ItemDetail row={r} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function keyOf(row: ItemRow): string | null {
  return typeof row.answer_key === 'string' ? row.answer_key : null;
}

function OptionCounts({ row }: { row: ItemRow }) {
  const entries = Object.entries(row.options).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return '–';
  const key = keyOf(row);
  return (
    <span className="flex flex-wrap gap-1 text-xs tabular-nums">
      {entries.map(([label, count]) => (
        <span
          key={label}
          className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 ${label === key ? 'bg-ok-soft text-ok-ink' : 'bg-muted text-ink-soft'}`}
        >
          {label === key && (
            <>
              <IconCheck size={12} strokeWidth={3} />
              <span className="sr-only">Đáp án đúng</span>
            </>
          )}
          {label}: {count}
        </span>
      ))}
    </span>
  );
}

/** The question itself with a bar per option, so the admin can see why a distractor works or not. */
function ItemDetail({ row }: { row: ItemRow }) {
  const load = useCallback(
    async () => (await loadQuestions([row.question_id]))[0] ?? null,
    [row.question_id],
  );
  const { data, loading, error, reload } = useAsync<OtQuestion | null>(load);
  if (loading) return <Skeleton className="h-24" />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <p className="text-sm text-ink-soft">Câu này không còn trong ngân hàng.</p>;
  const key = keyOf(row);
  const total = Math.max(
    1,
    Object.values(row.options).reduce((a, b) => a + b, 0),
  );
  return (
    <div className="space-y-3 text-sm">
      {data.stimulus?.html && (
        <details className="rounded-xl bg-surface p-3 ring-1 ring-line">
          <summary className="cursor-pointer font-medium">Đoạn văn hoặc bài nghe</summary>
          <div className="mt-2 max-h-60 overflow-y-auto">
            <Rich html={data.stimulus.html} />
          </div>
        </details>
      )}
      {data.stem_html && <Rich html={data.stem_html} />}
      {data.options.length > 0 && (
        <ul className="space-y-1.5">
          {data.options.map((o, i) => {
            const count = row.options[o.label] ?? 0;
            const isKey = o.label === key;
            return (
              <li
                key={i}
                className="grid grid-cols-[minmax(0,1fr)_4rem_2rem] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_3rem]"
              >
                <span
                  className={`flex items-start gap-1.5 ${isKey ? 'font-semibold text-ok-ink' : 'text-ink'}`}
                >
                  {o.label}. <Rich html={o.html} />
                  {isKey && (
                    <>
                      <IconCheck size={14} strokeWidth={3} className="mt-0.5 shrink-0" />
                      <span className="sr-only">Đáp án đúng</span>
                    </>
                  )}
                </span>
                <span className="h-2.5 rounded-full bg-muted">
                  <span
                    className={`block h-2.5 rounded-full ${isKey ? 'bg-ok' : 'bg-ink-faint'}`}
                    style={{ width: `${(count / total) * 100}%` }}
                  />
                </span>
                <span className="text-right text-ink-soft tabular-nums">{count}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
