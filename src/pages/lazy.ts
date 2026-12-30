import { lazy, type ComponentType } from 'react';

// Course and admin pages load on demand so the first page stays small.

const learnerPages: (() => Promise<unknown>)[] = [];

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the type lazy() itself accepts
function page<M, C extends ComponentType<any>>(load: () => Promise<M>, pick: (module: M) => C) {
  return lazy(() => load().then((m) => ({ default: pick(m) })));
}

/** A page most learners open, so its code is fetched ahead of the first tap. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
function learnerPage<M, C extends ComponentType<any>>(load: () => Promise<M>, pick: (module: M) => C) {
  learnerPages.push(load);
  return page(load, pick);
}

export const TodayPage = learnerPage(
  () => import('./roadmap/TodayPage.tsx'),
  (m) => m.TodayPage,
);
export const RoadmapPage = learnerPage(
  () => import('./roadmap/RoadmapPage.tsx'),
  (m) => m.RoadmapPage,
);
export const FlashcardsPage = learnerPage(
  () => import('./roadmap/FlashcardsPage.tsx'),
  (m) => m.FlashcardsPage,
);
export const ScoresPage = learnerPage(
  () => import('./roadmap/ScoresPage.tsx'),
  (m) => m.ScoresPage,
);
export const LeaderboardPage = learnerPage(
  () => import('./roadmap/LeaderboardPage.tsx'),
  (m) => m.LeaderboardPage,
);
export const ProgressTab = learnerPage(
  () => import('./roadmap/ProgressTab.tsx'),
  (m) => m.ProgressTab,
);
export const PlacementPage = page(
  () => import('./roadmap/PlacementPage.tsx'),
  (m) => m.PlacementPage,
);
export const ResetPasswordPage = page(
  () => import('./auth/ResetPasswordPage.tsx'),
  (m) => m.ResetPasswordPage,
);

export const BankHomePage = learnerPage(
  () => import('../features/bank/BankHomePage.tsx'),
  (m) => m.BankHomePage,
);
export const PracticePage = learnerPage(
  () => import('../features/bank/PracticePage.tsx'),
  (m) => m.PracticePage,
);
export const TaskPracticePage = learnerPage(
  () => import('../features/bank/TaskPracticePage.tsx'),
  (m) => m.TaskPracticePage,
);
export const ExamSetupPage = learnerPage(
  () => import('../features/bank/ExamSetupPage.tsx'),
  (m) => m.ExamSetupPage,
);
export const ExamPage = learnerPage(
  () => import('../features/bank/ExamPage.tsx'),
  (m) => m.ExamPage,
);
export const ResultPage = learnerPage(
  () => import('../features/bank/ResultPage.tsx'),
  (m) => m.ResultPage,
);
export const ReviewPage = learnerPage(
  () => import('../features/bank/ReviewPage.tsx'),
  (m) => m.ReviewPage,
);
export const BankProgressPage = page(
  () => import('../features/bank/BankProgressPage.tsx'),
  (m) => m.BankProgressPage,
);

export const ProductiveHubPage = page(
  () => import('../features/productive/ProductiveHubPage.tsx'),
  (m) => m.ProductiveHubPage,
);
export const ProductiveTaskPage = page(
  () => import('../features/productive/ProductiveTaskPage.tsx'),
  (m) => m.ProductiveTaskPage,
);
export const WritingEditorPage = page(
  () => import('../features/productive/WritingEditorPage.tsx'),
  (m) => m.WritingEditorPage,
);
export const SpeakingPage = page(
  () => import('../features/productive/SpeakingPage.tsx'),
  (m) => m.SpeakingPage,
);
export const SubmissionPage = page(
  () => import('../features/productive/SubmissionPage.tsx'),
  (m) => m.SubmissionPage,
);

export const AdminLayout = page(
  () => import('./admin/AdminLayout.tsx'),
  (m) => m.AdminLayout,
);
export const AdminOverviewPage = page(
  () => import('./admin/AdminOverviewPage.tsx'),
  (m) => m.AdminOverviewPage,
);
export const AdminLearnersPage = page(
  () => import('./admin/AdminLearnersPage.tsx'),
  (m) => m.AdminLearnersPage,
);
export const AdminItemsPage = page(
  () => import('./admin/AdminItemsPage.tsx'),
  (m) => m.AdminItemsPage,
);
export const AdminUsersPage = page(
  () => import('./admin/AdminUsersPage.tsx'),
  (m) => m.AdminUsersPage,
);
export const AdminUserPage = page(
  () => import('./admin/AdminUserPage.tsx'),
  (m) => m.AdminUserPage,
);
export const AdminReviewPage = page(
  () => import('./admin/AdminReviewPage.tsx'),
  (m) => m.AdminReviewPage,
);

/** What browsers tell about the connection; not in the DOM typings because not all have it. */
interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Fetches the learner pages in the background, so changing tabs is instant.
 * Skipped on slow or metered connections. Returns a function that cancels it.
 */
export function loadLearnerPagesWhenIdle(): () => void {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  if (connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? '')) return () => {};
  // Failures do not matter here: opening the page tries again.
  const run = () => void Promise.allSettled(learnerPages.map((load) => load()));
  if (typeof requestIdleCallback !== 'function') {
    const timer = setTimeout(run, 2000);
    return () => clearTimeout(timer);
  }
  const id = requestIdleCallback(run, { timeout: 5000 });
  return () => cancelIdleCallback(id);
}
