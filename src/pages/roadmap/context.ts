import { useCallback, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useFeedback } from '../../components/feedback-context.ts';
import type { Program, Track } from '../../content/schema.ts';
import { db, errorMessage } from '../../lib/supabase.ts';
import type { Enrollment } from '../../lib/types.ts';
import { unwrap, useAsync } from '../../lib/useAsync.ts';

export interface RoadmapContext {
  program: Program;
  title: string;
  /** Null until the learner is placed into a track. */
  track: Track | null;
  startDate: string | null;
  enrollment: Enrollment | undefined;
  /** Preview without an account, or an admin browsing a course they are not enrolled in. */
  preview: boolean;
  setPreviewTrack(track: Track): void;
}

export function useRoadmap(): RoadmapContext {
  return useOutletContext<RoadmapContext>();
}

/** The learner's completed task ids for one course, with optimistic toggling. */
export function useTaskProgress(program: Program, enabled: boolean) {
  const { toast } = useFeedback();
  const [done, setDone] = useState<ReadonlyMap<string, string>>(new Map());

  const load = useCallback(async () => {
    if (!enabled) return;
    const { data: session } = await db().auth.getSession();
    const rows = unwrap(
      await db()
        .from('task_progress')
        .select('task_id, completed_at')
        .eq('course_id', program)
        .eq('user_id', session.session?.user.id ?? ''),
    ) as { task_id: string; completed_at: string }[];
    setDone(new Map(rows.map((r) => [r.task_id, r.completed_at])));
  }, [program, enabled]);
  const { loading, error, reload } = useAsync(load);

  /** Resolves to whether the change was saved. */
  const toggle = useCallback(
    async (taskId: string): Promise<boolean> => {
      if (!enabled) return false;
      const before = done.get(taskId);
      const put = (completedAt: string | undefined) =>
        setDone((m) => {
          const next = new Map(m);
          if (completedAt === undefined) next.delete(taskId);
          else next.set(taskId, completedAt);
          return next;
        });
      put(before === undefined ? new Date().toISOString() : undefined);
      const { error: err } =
        before === undefined
          ? await db().from('task_progress').insert({ course_id: program, task_id: taskId })
          : await db().from('task_progress').delete().eq('task_id', taskId);
      if (!err) return true;
      put(before);
      toast(`Chưa lưu được. ${errorMessage(err)}`, { tone: 'error' });
      return false;
    },
    [done, enabled, program, toast],
  );

  return { done, toggle, error, loading, reload };
}
