import { Mascot, type Mood } from '../../components/art/Mascot.tsx';
import { IconCheck, IconMoon } from '../../components/icons.tsx';
import { DAY_NAMES, DAY_SHORT, formatDayMonth } from '../../lib/dates.ts';
import type { DaySummary } from '../../lib/roadmap.ts';

const REST_DAY = 7;

function describe(d: DaySummary, today: boolean) {
  const name =
    DAY_NAMES[d.day - 1] + (d.date ? ` ${formatDayMonth(d.date)}` : '') + (today ? ', hôm nay' : '');
  return d.total === 0 ? `${name}: ngày nghỉ` : `${name}: xong ${d.done}/${d.total} việc`;
}

function moodOf(d: DaySummary): Mood {
  if (d.day === REST_DAY) return 'sleepy';
  return d.total > 0 && d.done === d.total ? 'cheer' : 'happy';
}

/** The seven days of a week with what is done on each; Bé Cú sits on today. */
export function WeekStrip({
  days,
  today,
  selected,
  onSelect,
}: {
  days: DaySummary[];
  /** Today's date, or null when the dates mean nothing yet (preview). */
  today: string | null;
  selected: number;
  onSelect(day: number): void;
}) {
  return (
    <div role="group" aria-label="Chọn ngày" className="flex gap-1 pt-9 sm:gap-2">
      {days.map((d) => {
        const isToday = d.date !== null && d.date === today;
        const active = d.day === selected;
        const complete = d.total > 0 && d.done === d.total;
        return (
          <button
            key={d.day}
            type="button"
            aria-pressed={active}
            aria-current={isToday ? 'date' : undefined}
            aria-label={describe(d, isToday)}
            onClick={() => onSelect(d.day)}
            className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-2 transition ${
              active ? 'bg-brand text-on-solid shadow-soft' : 'bg-subtle text-ink-soft hover:bg-muted'
            }`}
          >
            {isToday && (
              <Mascot
                mood={moodOf(d)}
                size={38}
                decorative
                className="pointer-events-none absolute bottom-full left-1/2 mb-[-5px] -translate-x-1/2"
              />
            )}
            <span className="text-xs">{DAY_SHORT[d.day - 1]}</span>
            {d.date && (
              <span
                className={`text-base leading-tight font-semibold tabular-nums ${active ? '' : 'text-ink'}`}
              >
                {Number(d.date.slice(8))}
              </span>
            )}
            <span className="grid h-5 place-items-center text-xs tabular-nums">
              {d.total === 0 ? (
                <IconMoon size={14} />
              ) : complete ? (
                <span
                  className={`grid h-4.5 w-4.5 place-items-center rounded-full ${
                    active ? 'bg-on-solid text-brand' : 'bg-ok text-on-solid'
                  }`}
                >
                  <IconCheck size={12} strokeWidth={3.5} />
                </span>
              ) : (
                `${d.done}/${d.total}`
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
