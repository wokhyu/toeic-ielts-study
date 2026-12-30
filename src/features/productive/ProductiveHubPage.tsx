import { useCallback, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { IconMic, IconPencil, IconUsers } from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { Badge, Button, Card, EmptyState, ErrorBox, PageSkeleton } from '../../components/ui.tsx';
import { roadmaps, speakingSets, writingPrompts } from '../../content/index.ts';
import { formatDateVN, toDateVN, todayVN } from '../../lib/dates.ts';
import { formatBand } from '../../lib/ielts.ts';
import { positionOn, unitLabel, unitOf } from '../../lib/roadmap.ts';
import { useAsync } from '../../lib/useAsync.ts';
import { useRoadmap } from '../../pages/roadmap/context.ts';
import { IELTS_BASE, listSubmissions, promptTitle, testPart, type SubmissionSummary } from './data.ts';
import { SpeakingRow, WritingRow } from './PromptRows.tsx';

const TABS = [
  { id: 'viet', label: 'Writing' },
  { id: 'noi', label: 'Speaking' },
  { id: 'cua-toi', label: 'Bài của tôi' },
  { id: 'cham-cheo', label: 'Chấm chéo' },
] as const;
type TabId = (typeof TABS)[number]['id'];

/** IELTS Writing and Speaking: prompts by week, the learner's own work, and classmates' work to review. */
export function ProductiveHubPage() {
  const [params, setParams] = useSearchParams();
  const tab: TabId = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'viet';
  const reviewTask = params.get('nv');
  const { startDate } = useRoadmap();
  // Prompts are numbered by topic; an IELTS topic lasts two roadmap weeks.
  const unit = unitOf(
    roadmaps.ielts,
    startDate ? positionOn(startDate, todayVN(), roadmaps.ielts.length).week : 1,
  );

  const load = useCallback(async () => {
    const [mine, others] = await Promise.all([listSubmissions('mine'), listSubmissions('others')]);
    return { mine, others };
  }, []);
  const { data, loading, error, reload } = useAsync(load);
  const waiting = (data?.others ?? []).filter((s) => !s.reviewed_by_me).length;
  const openTab = (id: TabId) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set('tab', id);
      return next;
    });

  return (
    <div className="space-y-4">
      <Segmented
        label="Viết và nói"
        value={tab}
        onChange={(id) => openTab(id)}
        options={TABS.map((t) => ({
          value: t.id,
          label:
            t.id === 'cham-cheo' && waiting > 0 ? (
              <>
                {t.label}
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs font-semibold text-on-solid tabular-nums">
                  {waiting}
                  <span className="sr-only"> bài chờ chấm</span>
                </span>
              </>
            ) : (
              t.label
            ),
        }))}
      />

      {tab === 'viet' && <WritingPrompts unit={unit} mine={data?.mine ?? []} />}
      {tab === 'noi' && <SpeakingSets unit={unit} mine={data?.mine ?? []} />}
      {(tab === 'cua-toi' || tab === 'cham-cheo') &&
        (loading ? (
          <PageSkeleton />
        ) : error ? (
          <ErrorBox message={error} onRetry={reload} />
        ) : tab === 'cua-toi' ? (
          data && data.mine.length > 0 ? (
            <SubmissionList rows={data.mine} />
          ) : (
            <EmptyState
              title="Bạn chưa nộp bài nào"
              mood="happy"
              action={<Button onClick={() => openTab('viet')}>Chọn đề Writing</Button>}
            >
              Bài đã nộp và nhận xét của bạn cùng khóa sẽ nằm ở đây.
            </EmptyState>
          )
        ) : data && data.others.length > 0 ? (
          <>
            <p className="text-sm text-ink-soft">
              Chấm theo 4 tiêu chí IELTS và để lại nhận xét cụ thể: một điểm làm tốt, một điểm nên sửa.
            </p>
            <SubmissionList
              rows={[...data.others].sort((a, b) => Number(a.reviewed_by_me) - Number(b.reviewed_by_me))}
              reviewTask={reviewTask}
              showAuthor
            />
          </>
        ) : (
          <EmptyState title="Chưa có bài nào để chấm">
            Khi bạn cùng khóa nộp bài và bật chia sẻ, bài sẽ hiện ở đây.
          </EmptyState>
        ))}
    </div>
  );
}

/** A card of prompt rows; this week's stands out. */
function PromptGroup({ title, now, children }: { title: string; now?: boolean; children: ReactNode }) {
  return (
    <Card variant={now ? 'hero' : 'plain'} className="overflow-hidden !p-0">
      <h2 className="flex items-center gap-2 px-4 py-3 font-semibold text-ink sm:px-5">
        {title}
        {now && <Badge color="coral">Tuần này</Badge>}
      </h2>
      <ul
        className={`divide-y border-t ${now ? 'divide-brand/15 border-brand/15' : 'divide-line border-line'}`}
      >
        {children}
      </ul>
    </Card>
  );
}

function WritingPrompts({ unit, mine }: { unit: number; mine: SubmissionSummary[] }) {
  const done = new Set(mine.filter((s) => s.kind === 'writing').map((s) => s.prompt_id));
  const units = [...new Set(writingPrompts.map((p) => p.week))];
  const group = (u: number) => (
    <PromptGroup key={u} title={unitLabel(roadmaps.ielts, u)} now={u === unit}>
      {writingPrompts
        .filter((p) => p.week === u)
        .map((p) => (
          <WritingRow key={p.id} prompt={p} to={`${IELTS_BASE}/viet/${p.id}`} done={done.has(p.id)} />
        ))}
    </PromptGroup>
  );
  return (
    <>
      {units.includes(unit) && group(unit)}
      <div className="grid items-start gap-4 md:grid-cols-2">
        {units.filter((u) => u !== unit).map(group)}
      </div>
    </>
  );
}

function SpeakingSets({ unit, mine }: { unit: number; mine: SubmissionSummary[] }) {
  const done = new Set(mine.filter((s) => s.kind === 'speaking').map((s) => s.prompt_id));
  const row = (s: (typeof speakingSets)[number], weeks?: string) => (
    <SpeakingRow key={s.id} set={s} to={`${IELTS_BASE}/noi/${s.id}`} weeks={weeks} done={done.has(s.id)} />
  );
  const current = speakingSets.filter((s) => s.week === unit);
  return (
    <>
      {current.length > 0 && (
        <PromptGroup title={unitLabel(roadmaps.ielts, unit)} now>
          {current.map((s) => row(s))}
        </PromptGroup>
      )}
      <PromptGroup title="Các tuần khác">
        {speakingSets.filter((s) => s.week !== unit).map((s) => row(s, unitLabel(roadmaps.ielts, s.week)))}
      </PromptGroup>
    </>
  );
}

function SubmissionList({
  rows,
  showAuthor,
  reviewTask,
}: {
  rows: SubmissionSummary[];
  showAuthor?: boolean;
  reviewTask?: string | null;
}) {
  return (
    <Card className="overflow-hidden !p-0">
      <ul className="divide-y divide-line">
        {rows.map((s) => (
          <li key={s.id}>
            <Link
              to={`${IELTS_BASE}/bai/${s.id}${reviewTask ? `?nv=${encodeURIComponent(reviewTask)}` : ''}`}
              className="flex min-h-16 items-center gap-3 px-4 py-3 transition hover:bg-subtle sm:px-5"
            >
              <span
                className={`hidden h-10 w-10 shrink-0 place-items-center rounded-xl min-[23rem]:grid ${
                  s.kind === 'writing' ? 'bg-brand-soft text-brand-ink' : 'bg-lilac-soft text-ink'
                }`}
              >
                {s.kind === 'writing' ? <IconPencil /> : <IconMic />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-ink">{promptTitle(s.kind, s.prompt_id)}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
                  {showAuthor && <span className="font-medium text-ink-soft">{s.author}</span>}
                  <span>{testPart(s.kind, s.prompt_id)}</span>
                  <span>{formatDateVN(toDateVN(s.created_at))}</span>
                  {s.kind === 'writing' && <span>{s.word_count} từ</span>}
                  {!showAuthor && !s.shared && <span>Chỉ mình bạn xem được</span>}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-ink-soft">
                {showAuthor ? (
                  s.reviewed_by_me ? (
                    <Badge color="green">Đã chấm</Badge>
                  ) : (
                    <Badge color="yellow">Chờ chấm</Badge>
                  )
                ) : (
                  s.peer_overall !== null && <Badge color="blue">Band {formatBand(s.peer_overall)}</Badge>
                )}
                {s.reviews > 0 && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <IconUsers size={14} /> {s.reviews} nhận xét
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
