import { useCallback } from 'react';
import { IconFlame, IconMedal } from '../../components/icons.tsx';
import { Badge, Card, EmptyState, ErrorBox, InfoHint, PageSkeleton } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth-context.ts';
import { formatDateVN } from '../../lib/dates.ts';
import { db } from '../../lib/supabase.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { useRoadmap } from './context.ts';

interface Row {
  user_id: string;
  display_name: string;
  track: string | null;
  tasks_done: number;
  active_days: number;
  streak: number;
  last_active: string | null;
  badges: number;
}

const MEDAL = ['bg-butter text-on-butter', 'bg-muted text-ink', 'bg-accent-soft text-accent-ink'];

function Rank({ place }: { place: number }) {
  return (
    <span
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums ${
        MEDAL[place - 1] ?? 'text-ink-soft'
      }`}
    >
      {place}
    </span>
  );
}

function Streak({ days }: { days: number }) {
  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap tabular-nums ${
        days > 0 ? 'text-accent-ink' : 'text-ink-muted'
      }`}
    >
      <IconFlame size={16} /> {days} ngày
    </span>
  );
}

export function LeaderboardPage() {
  const { program } = useRoadmap();
  const { session } = useAuth();
  const load = useCallback(
    async () => unwrap(await db().rpc('get_leaderboard', { p_course: program })) as Row[],
    [program],
  );
  const { data, loading, error, reload } = useAsync(load);

  if (loading) return <PageSkeleton rows={5} />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const rows = data ?? [];
  if (rows.length === 0) {
    return (
      <EmptyState title="Chưa có ai trong bảng xếp hạng">
        Thành viên được duyệt vào khóa sẽ hiện ở đây.
      </EmptyState>
    );
  }

  const me = session?.user.id;
  const myPlace = rows.findIndex((r) => r.user_id === me) + 1;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="font-semibold text-ink">
          {myPlace > 0
            ? `Bạn đang hạng ${myPlace} trong ${rows.length} người`
            : `${rows.length} người cùng học`}
        </h2>
        <InfoHint label="cách xếp hạng">
          Xếp theo chuỗi ngày học liên tiếp: ngày nào có làm câu hỏi, tích việc hoặc ôn thẻ đều tính. Bằng
          nhau thì ai xong nhiều việc hơn đứng trước. Chỉ tính thành viên đã được duyệt vào khóa.
        </InfoHint>
      </div>
      <Card className="overflow-hidden !p-0">
        <ol className="divide-y divide-line">
          {rows.map((r, i) => (
            <li
              key={r.user_id}
              className={`flex items-center gap-3 px-3 py-3 sm:px-5 ${r.user_id === me ? 'bg-brand-soft' : ''}`}
            >
              <Rank place={i + 1} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2">
                  <span className="min-w-0 font-medium break-words text-ink">{r.display_name}</span>
                  {r.user_id === me && <Badge color="blue">Bạn</Badge>}
                </p>
                <p className="flex flex-wrap gap-x-3 text-xs text-ink-muted tabular-nums">
                  {r.track && <span>Nhánh {r.track}</span>}
                  <span>{r.tasks_done} việc xong</span>
                  <span>{r.active_days} ngày có học</span>
                  {r.last_active && (
                    <span className="hidden sm:inline">học gần nhất {formatDateVN(r.last_active)}</span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-0.5 text-sm sm:flex-row sm:items-center sm:gap-5">
                {r.badges > 0 && (
                  <span className="order-2 inline-flex items-center gap-1 text-ink-soft tabular-nums sm:order-1">
                    <IconMedal size={16} /> {r.badges}
                    <span className="sr-only"> huy hiệu</span>
                  </span>
                )}
                <span className="order-1 sm:order-2">
                  <Streak days={r.streak} />
                </span>
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
