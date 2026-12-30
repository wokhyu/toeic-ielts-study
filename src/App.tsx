import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './components/AuthProvider.tsx';
import { FeedbackProvider } from './components/FeedbackProvider.tsx';
import { RequireAdmin, RequireAuth, RequireCourse } from './components/guards.tsx';
import { Layout } from './components/Layout.tsx';
import type { Program } from './content/schema.ts';
import { BankLayout } from './features/bank/BankLayout.tsx';
import { useAuth } from './lib/auth-context.ts';
import { LoginPage } from './pages/auth/LoginPage.tsx';
import { RegisterPage } from './pages/auth/RegisterPage.tsx';
import { CoursesPage } from './pages/CoursesPage.tsx';
import {
  AdminItemsPage,
  AdminLayout,
  AdminLearnersPage,
  AdminOverviewPage,
  AdminReviewPage,
  AdminUserPage,
  AdminUsersPage,
  BankHomePage,
  BankProgressPage,
  ExamPage,
  ExamSetupPage,
  FlashcardsPage,
  LeaderboardPage,
  loadLearnerPagesWhenIdle,
  PlacementPage,
  PracticePage,
  ProductiveHubPage,
  ProductiveTaskPage,
  ProgressTab,
  ResetPasswordPage,
  ResultPage,
  ReviewPage,
  RoadmapPage,
  ScoresPage,
  SpeakingPage,
  SubmissionPage,
  TaskPracticePage,
  TodayPage,
  WritingEditorPage,
} from './pages/lazy.ts';
import { RoadmapLayout } from './pages/roadmap/RoadmapLayout.tsx';

/** Practice, exams and review of a course's question bank, under its own route prefix. */
function bankRoutes() {
  return (
    <>
      <Route index element={<BankHomePage />} />
      <Route path="chu-de/:topicId" element={<PracticePage />} />
      <Route path="the/:tag" element={<PracticePage />} />
      <Route path="nv/:taskId" element={<TaskPracticePage />} />
      <Route path="thi-thu" element={<ExamSetupPage />} />
      <Route path="thi-thu/:attemptId" element={<ExamPage />} />
      <Route path="ket-qua/:attemptId" element={<ResultPage />} />
      <Route path="on-lai" element={<ReviewPage />} />
      <Route path="tien-bo" element={<BankProgressPage />} />
    </>
  );
}

function roadmapRoutes(program: Program) {
  const tested = program !== 'french';
  return (
    <>
      <Route
        path={`c/${program}`}
        element={
          <RequireAuth>
            <RequireCourse course={program}>
              <RoadmapLayout program={program} preview={false} />
            </RequireCourse>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="hom-nay" replace />} />
        <Route path="hom-nay" element={<TodayPage />} />
        <Route path="lo-trinh" element={<RoadmapPage />} />
        {tested && <Route path="bai-test" element={<PlacementPage program={program} />} />}
        <Route path="flashcard" element={<FlashcardsPage />} />
        <Route path="diem-thi-thu" element={<ScoresPage />} />
        <Route path="xep-hang" element={<LeaderboardPage />} />
        <Route path="tien-bo" element={<ProgressTab />} />
        {program === 'ielts' && (
          <>
            <Route path="viet-noi" element={<ProductiveHubPage />} />
            <Route path="viet-noi/nv/:taskId" element={<ProductiveTaskPage />} />
            <Route path="viet/:promptId" element={<WritingEditorPage />} />
            <Route path="noi/:setId" element={<SpeakingPage />} />
            <Route path="bai/:submissionId" element={<SubmissionPage />} />
          </>
        )}
        {tested && (
          <Route path="luyen" element={<BankLayout course={program} base={`/c/${program}/luyen`} />}>
            {bankRoutes()}
          </Route>
        )}
      </Route>
      <Route path={`xem-truoc/${program}`} element={<RoadmapLayout program={program} preview />}>
        <Route index element={<Navigate to="lo-trinh" replace />} />
        <Route path="lo-trinh" element={<RoadmapPage />} />
        {tested && <Route path="bai-test" element={<PlacementPage program={program} />} />}
      </Route>
    </>
  );
}

/** Fetches the course pages in the background once someone is signed in. */
function LoadAhead() {
  const signedIn = useAuth().session !== null;
  useEffect(() => (signedIn ? loadLearnerPagesWhenIdle() : undefined), [signedIn]);
  return null;
}

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <FeedbackProvider>
          <LoadAhead />
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Navigate to="/khoa-hoc" replace />} />
              <Route path="khoa-hoc" element={<CoursesPage />} />
              <Route path="dang-nhap" element={<LoginPage />} />
              <Route path="dang-ky" element={<RegisterPage />} />
              <Route
                path="doi-mat-khau"
                element={
                  <RequireAuth>
                    <ResetPasswordPage />
                  </RequireAuth>
                }
              />

              {roadmapRoutes('toeic')}
              {roadmapRoutes('ielts')}
              {roadmapRoutes('french')}

              <Route
                path="c/on-tap-11"
                element={
                  <RequireAuth>
                    <RequireCourse course="on-tap-11">
                      <BankLayout course="on-tap-11" base="/c/on-tap-11" title="Ôn tập Toán · Lý · Hóa 11" />
                    </RequireCourse>
                  </RequireAuth>
                }
              >
                {bankRoutes()}
              </Route>

              <Route
                path="admin"
                element={
                  <RequireAuth>
                    <RequireAdmin>
                      <AdminLayout />
                    </RequireAdmin>
                  </RequireAuth>
                }
              >
                <Route index element={<AdminOverviewPage />} />
                <Route path="hoc-vien" element={<AdminLearnersPage />} />
                <Route path="cau-hoi" element={<AdminItemsPage />} />
                <Route path="tai-khoan" element={<AdminUsersPage />} />
                <Route path="duyet-dap-an" element={<AdminReviewPage />} />
                <Route path="nguoi-dung/:userId" element={<AdminUserPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/khoa-hoc" replace />} />
            </Route>
          </Routes>
        </FeedbackProvider>
      </AuthProvider>
    </HashRouter>
  );
}
