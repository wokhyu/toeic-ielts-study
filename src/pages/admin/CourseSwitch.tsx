import { Segmented } from '../../components/Segmented.tsx';
import type { CourseId } from '../../lib/types.ts';
import { ADMIN_COURSES } from './useAdminCourse.ts';

/** Which course the admin page is about; `all` adds a choice for every course together. */
export function CourseSwitch({
  value,
  onChange,
  all = false,
}: {
  value: CourseId | null;
  onChange(course: CourseId | null): void;
  all?: boolean;
}) {
  return (
    <Segmented
      label="Khóa học"
      value={value ?? 'all'}
      onChange={(v) => onChange(v === 'all' ? null : v)}
      options={[
        ...(all ? [{ value: 'all' as const, label: 'Tất cả' }] : []),
        ...ADMIN_COURSES.map((c) => ({ value: c.id, label: c.label })),
      ]}
    />
  );
}
