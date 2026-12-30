import { Link, Navigate, useParams } from 'react-router-dom';
import { buttonClass } from '../../components/styles.ts';
import { Card, EmptyState } from '../../components/ui.tsx';
import { roadmaps, speakingSets, writingPrompts } from '../../content/index.ts';
import { findTask, unitOf } from '../../lib/roadmap.ts';
import { IELTS_BASE } from './data.ts';
import { WritingRow } from './PromptRows.tsx';

/** `viet-noi/nv/:taskId`: where a Writing, Speaking or review task's "Làm ngay" button lands. */
export function ProductiveTaskPage() {
  const { taskId = '' } = useParams();
  const found = findTask(roadmaps.ielts, taskId);
  const kind = found?.task.practice?.kind;
  const nv = `nv=${encodeURIComponent(taskId)}`;
  const back = (
    <Link to={`${IELTS_BASE}/hom-nay`} className={buttonClass('primary')}>
      Về trang Hôm nay
    </Link>
  );

  if (!found || (kind !== 'writing' && kind !== 'speaking' && kind !== 'review')) {
    return <EmptyState title="Không tìm thấy việc này" mood="thinking" action={back} />;
  }
  const unit = unitOf(roadmaps.ielts, found.week);
  if (kind === 'review') return <Navigate to={`${IELTS_BASE}/viet-noi?tab=cham-cheo&${nv}`} replace />;
  if (kind === 'speaking') {
    const set = speakingSets.find((s) => s.week === unit);
    return set ? (
      <Navigate to={`${IELTS_BASE}/noi/${set.id}?${nv}`} replace />
    ) : (
      <EmptyState title="Tuần này chưa có bộ câu hỏi Speaking" action={back} />
    );
  }

  const prompts = writingPrompts.filter((p) => p.week === unit);
  return (
    <Card className="mx-auto max-w-2xl overflow-hidden !p-0">
      <div className="p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-balance text-ink">{found.task.title}</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Chọn một đề của tuần {found.week}. Nộp bài xong thì việc này tự được tích.
        </p>
      </div>
      <ul className="divide-y divide-line border-t border-line">
        {prompts.map((p) => (
          <WritingRow key={p.id} prompt={p} to={`${IELTS_BASE}/viet/${p.id}?${nv}`} done={false} />
        ))}
      </ul>
    </Card>
  );
}
