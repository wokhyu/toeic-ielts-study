import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { DailyActivity, type DailyRow } from '../../components/charts/DailyActivity.tsx';
import { Heatmap } from '../../components/charts/Heatmap.tsx';
import { IconBell, IconCheck, IconClock, IconFlame, IconUsers } from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { buttonClass } from '../../components/styles.ts';
import { Card, ErrorBox, InfoHint, PageSkeleton, StatTile } from '../../components/ui.tsx';
import { addDays, todayVN } from '../../lib/dates.ts';
import { percent } from '../../lib/streak.ts';
import { db } from '../../lib/supabase.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';
import { CourseSwitch } from './CourseSwitch.tsx';
import { useAdminCourse } from './useAdminCourse.ts';

interface Overview {
  from: string;
  to: string;
  kpis: {
    active_7d: number;
    active_30d: number;
    active_range: number;
    answers: number;
    correct: number;
    tasks: number;
    cards: number;
    study_minutes: number;
    pending: number;
  };
  daily: (DailyRow & { learners: number })[];
  funnel: { requested: number; approved: number; started: number; active_7d: number };
  tracks: { A: number; B: number; C: number; none: number };
}

const RANGES = ['7', '30', '90'] as const;

const TRACKS = [
  ['A', 'Nhánh A, nền tảng'],
  ['B', 'Nhánh B, trung cấp'],
  ['C', 'Nhánh C, nâng cao'],
  ['none', 'Chưa xếp nhánh'],
] as const;

export function AdminOverviewPage() {
  const [course, setCourse] = useAdminCourse(true);
  const [range, setRange] = useState<(typeof RANGES)[number]>('30');
  const days = Number(range);
  const load = useCallback(async () => {
    const to = todayVN();
    return unwrap(
      await db().rpc('admin_overview', { p_course: course, p_from: addDays(to, -(days - 1)), p_to: to }),
    ) as Overview;
  }, [course, days]);
  const { data, loading, error, reload } = useAsync(load);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <CourseSwitch value={course} onChange={setCourse} all />
        <Segmented
          label="Khoảng thời gian"
          value={range}
          onChange={(r) => setRange(r)}
          options={RANGES.map((r) => ({ value: r, label: `${r} ngày` }))}
        />
      </div>

      {error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : data ? (
        // The old numbers stay, dimmed, while the new ones load.
        <div className={`space-y-4 transition-opacity ${loading ? 'opacity-50' : ''}`} aria-busy={loading}>
          <OverviewBody data={data} days={days} />
        </div>
      ) : (
        <PageSkeleton />
      )}
    </div>
  );
}

function Meter({
  label,
  value,
  total,
  muted,
}: {
  label: string;
  value: number;
  total: number;
  muted?: boolean;
}) {
  return (
    <li>
      <div className="flex justify-between text-sm">
        <span className="text-ink">{label}</span>
        <span className="text-ink-soft tabular-nums">
          <b className="mr-2 text-ink">{value}</b>
          {percent(value, total)}%
        </span>
      </div>
      <div className="mt-1 h-3 rounded-full bg-muted">
        <div
          className={`h-3 rounded-full ${muted ? 'bg-line-strong' : 'bg-brand'}`}
          style={{ width: `${total > 0 ? (value / total) * 100 : 0}%` }}
        />
      </div>
    </li>
  );
}

function OverviewBody({ data, days }: { data: Overview; days: number }) {
  const k = data.kpis;
  const funnel = [
    { label: 'Gửi yêu cầu', value: data.funnel.requested },
    { label: 'Được duyệt', value: data.funnel.approved },
    { label: 'Đã bắt đầu học', value: data.funnel.started },
    { label: 'Học trong 7 ngày qua', value: data.funnel.active_7d },
  ];
  const trackTotal = data.tracks.A + data.tracks.B + data.tracks.C + data.tracks.none;

  return (
    <>
      {k.pending > 0 && (
        <Card variant="soft" className="flex items-center gap-3">
          <IconBell size={22} className="shrink-0 text-accent-ink" />
          <p className="min-w-0 flex-1 text-sm text-ink">
            <b>{k.pending}</b> yêu cầu vào khóa đang chờ duyệt.
          </p>
          <Link to="/admin/tai-khoan" className={buttonClass('primary', 'sm')}>
            Duyệt
          </Link>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Học viên hoạt động"
          value={k.active_7d}
          note={`trong 7 ngày, ${k.active_30d} trong 30 ngày`}
          icon={<IconUsers />}
          tone="brand"
        />
        <StatTile
          label={`Câu đã làm (${days} ngày)`}
          value={k.answers}
          note={k.answers > 0 ? `đúng ${percent(k.correct, k.answers)}%` : 'chưa có'}
          icon={<IconCheck />}
          tone="mint"
        />
        <StatTile
          label={`Việc đã xong (${days} ngày)`}
          value={k.tasks}
          note={`và ${k.cards} lượt ôn thẻ`}
          icon={<IconFlame />}
          tone="accent"
        />
        <StatTile
          label="Thời gian học ước tính"
          value={
            k.study_minutes >= 120 ? `${Math.round(k.study_minutes / 60)} giờ` : `${k.study_minutes} phút`
          }
          note={`trong ${days} ngày`}
          icon={<IconClock />}
          tone="lilac"
        />
      </div>

      <Card>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="font-semibold text-ink">Hoạt động theo ngày</h2>
          <InfoHint label="hoạt động theo ngày">
            Mỗi cột là một ngày (giờ Việt Nam), chồng ba phần: số câu đã trả lời, số việc lộ trình đã tích và
            số lượt ôn flashcard. Không tính tài khoản admin. Thời gian học ước tính = thời gian làm câu hỏi +
            số phút ghi trên các việc đã tích.
          </InfoHint>
        </div>
        <DailyActivity rows={data.daily} from={data.from} to={data.to} />
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <h2 className="font-semibold text-ink">Phễu học viên</h2>
            <InfoHint label="phễu học viên">
              Từ lúc gửi yêu cầu đến lúc học đều; mỗi bậc là số người còn lại, phần trăm tính trên số người
              gửi yêu cầu. Bậc tụt mạnh là chỗ cần hỗ trợ, ví dụ duyệt chậm hoặc vào khóa rồi chưa bắt đầu.
            </InfoHint>
          </div>
          <ol className="space-y-2.5">
            {funnel.map((f) => (
              <Meter key={f.label} label={f.label} value={f.value} total={funnel[0].value} />
            ))}
          </ol>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-ink">Phân bố nhánh</h2>
          {trackTotal === 0 ? (
            <p className="text-sm text-ink-soft">Chưa có học viên được duyệt.</p>
          ) : (
            <ul className="space-y-2.5">
              {TRACKS.map(([key, label]) => (
                <Meter
                  key={key}
                  label={label}
                  value={data.tracks[key]}
                  total={trackTotal}
                  muted={key === 'none'}
                />
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-semibold text-ink">Lịch học của cả lớp</h2>
        <Heatmap data={data.daily} today={data.to} days={Math.max(days, 63)} />
      </Card>
    </>
  );
}
