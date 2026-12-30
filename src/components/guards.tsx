import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth-context.ts';
import type { CourseId } from '../lib/types.ts';
import { EnrollmentGate } from './EnrollmentGate.tsx';
import { ErrorBox, PageSkeleton } from './ui.tsx';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, session } = useAuth();
  const location = useLocation();
  if (loading) return <PageSkeleton />;
  if (!session)
    return <Navigate to="/dang-nhap" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { loading, isAdmin, error, refresh } = useAuth();
  if (loading) return <PageSkeleton />;
  if (isAdmin) return <>{children}</>;
  if (error) return <ErrorBox message={error} onRetry={() => void refresh()} />;
  return <Navigate to="/khoa-hoc" replace />;
}

/** Course pages: only for approved learners (and admins). */
export function RequireCourse({ course, children }: { course: CourseId; children: ReactNode }) {
  const { loading, isAdmin, enrollmentFor, error, refresh } = useAuth();
  if (loading) return <PageSkeleton />;
  if (isAdmin || enrollmentFor(course)?.status === 'approved') return <>{children}</>;
  if (error) return <ErrorBox message={error} onRetry={() => void refresh()} />;
  return <EnrollmentGate course={course} />;
}
