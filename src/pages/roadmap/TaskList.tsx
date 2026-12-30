import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Confetti } from '../../components/effects.tsx';
import { IconArrowRight, IconCards, IconCheck, IconExternal, IconUsers } from '../../components/icons.tsx';
import { buttonClass } from '../../components/styles.ts';
import { Badge, type BadgeColor } from '../../components/ui.tsx';
import type { Program, Task } from '../../content/schema.ts';
import { canPractise, onFlashcards, taskHref } from '../../lib/roadmap.ts';
import type { TaskLinks } from './useTaskLinks.ts';

const SKILL: Record<Task['skill'], { label: string; color: BadgeColor }> = {
  listening: { label: 'Nghe', color: 'blue' },
  reading: { label: 'Đọc', color: 'lilac' },
  writing: { label: 'Viết', color: 'coral' },
  speaking: { label: 'Nói', color: 'yellow' },
  grammar: { label: 'Ngữ pháp', color: 'green' },
  vocab: { label: 'Từ vựng', color: 'gray' },
  mock: { label: 'Kiểm tra', color: 'red' },
};

export function TaskList({
  tasks,
  done,
  onToggle,
  program,
  links,
  highlightNext = false,
}: {
  tasks: Task[];
  done?: ReadonlyMap<string, string>;
  onToggle?: (taskId: string) => void;
  /** Links tasks to the page they are done on. Leave out in previews, where those pages are closed. */
  program?: Program;
  /** Shows "Làm ngay" on tasks linked to the question bank. */
  links?: TaskLinks;
  /** Gives the first unfinished task that opens on the site the main button. */
  highlightNext?: boolean;
}) {
  const [fire, setFire] = useState(0);
  const opens = (t: Task) =>
    Boolean((links && canPractise(t, links.mockWeeks)) || (program && onFlashcards(t)));
  const next = highlightNext ? tasks.find((t) => !done?.has(t.id) && opens(t))?.id : undefined;

  return (
    <div className="relative">
      <Confetti fire={fire} />
      <ul className="space-y-2">
        {tasks.map((t) => {
          const checked = done?.has(t.id) ?? false;
          const skill = SKILL[t.skill];
          return (
            <li
              key={t.id}
              className={`flex rounded-2xl ring-1 transition ${
                checked ? 'bg-ok-soft/60 ring-ok/20' : 'bg-surface ring-line'
              }`}
            >
              {onToggle ? (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  aria-label={t.title}
                  onClick={() => {
                    if (!checked) setFire((n) => n + 1);
                    onToggle(t.id);
                  }}
                  className="group grid h-12 w-12 shrink-0 place-items-center rounded-2xl"
                >
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full ring-2 transition ${
                      checked
                        ? 'animate-pop bg-ok text-on-solid ring-ok'
                        : 'text-transparent ring-field group-hover:text-brand group-hover:ring-brand'
                    }`}
                  >
                    <IconCheck size={14} strokeWidth={3} />
                  </span>
                </button>
              ) : (
                <span className="mt-[1.3rem] ml-4 h-2 w-2 shrink-0 rounded-full bg-line-strong" />
              )}
              <div className={`min-w-0 flex-1 py-3 pr-3 ${onToggle ? '' : 'pl-3'}`}>
                <p
                  className={`text-sm ${checked ? 'text-ink-muted line-through decoration-ok/60' : 'text-ink'}`}
                >
                  {t.title}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <Badge color={skill.color}>{skill.label}</Badge>
                  <Badge>{t.minutes} phút</Badge>
                  {t.group_activity && (
                    <Badge color="blue">
                      <IconUsers size={12} /> Nhóm
                    </Badge>
                  )}
                </div>
                {t.link && (
                  <a
                    href={t.link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-brand-ink underline underline-offset-2"
                  >
                    {t.link.label} <IconExternal size={14} />
                    <span className="sr-only">(mở tab mới)</span>
                  </a>
                )}
                {links && !checked && canPractise(t, links.mockWeeks) && (
                  <PractiseLink task={t} links={links} main={t.id === next} />
                )}
                {program && !checked && onFlashcards(t) && (
                  <Link
                    to={`/c/${program}/flashcard`}
                    className={buttonClass(t.id === next ? 'primary' : 'soft', 'sm', 'mt-2.5')}
                  >
                    <IconCards size={16} /> Mở Flashcard
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PractiseLink({ task, links, main }: { task: Task; links: TaskLinks; main: boolean }) {
  const link = task.practice!;
  const answered = link.kind === 'practice' ? (links.answered.get(task.id) ?? 0) : 0;
  const hint =
    link.kind === 'practice'
      ? answered > 0
        ? `Đã làm ${Math.min(answered, link.count)}/${link.count} câu, tự tích khi đủ`
        : `Tự tích khi làm đủ ${link.count} câu`
      : link.kind === 'mock'
        ? 'Đề thi thử trên web, tự tích khi nộp bài'
        : link.kind === 'speaking'
          ? 'Tự tích khi lưu bản ghi âm'
          : link.kind === 'review'
            ? 'Tự tích khi gửi nhận xét'
            : 'Tự tích khi nộp bài';
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
      <Link to={taskHref(links.program, task)} className={buttonClass(main ? 'primary' : 'soft', 'sm')}>
        {answered > 0 ? 'Làm tiếp' : 'Làm ngay'} <IconArrowRight size={14} />
      </Link>
      <span className="text-xs text-ink-muted">{hint}</span>
    </div>
  );
}
