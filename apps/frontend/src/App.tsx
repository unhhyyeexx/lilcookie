import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import { TeamsProvider } from "./contexts/TeamContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const TeamPage = lazy(() => import("./pages/TeamPage"));
const MyTeams = lazy(() => import("./pages/MyTeams"));
const OAuthApps = lazy(() => import("./pages/OAuthApps"));
const Login = lazy(() => import("./pages/Login"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const InvitePage = lazy(() => import("./pages/InvitePage"));
const SettingPage = lazy(() => import("./pages/SettingPage"));
const MyPage = lazy(() => import("./pages/MyPage"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30초간 fresh 유지
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <TeamsProvider>
            <Suspense fallback={<div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>}>
            <Routes>
              {/* 루트 경로 - 내 팀 페이지로 리다이렉트 */}
              <Route path="/" element={<Navigate to="/my-teams" replace />} />

              {/* 인증 관련 라우트 */}
              <Route path="/login" element={<Login />} />
              <Route path="/auth/callback" element={<AuthCallback />} />

              {/* 보호된 라우트 - 내 팀 목록 */}
              <Route
                path="/my-teams"
                element={
                  <ProtectedRoute>
                    <MyTeams />
                  </ProtectedRoute>
                }
              />

              {/* 보호된 라우트 - OAuth 앱 관리 */}
              <Route
                path="/oauth-apps"
                element={
                  <ProtectedRoute>
                    <OAuthApps />
                  </ProtectedRoute>
                }
              />

              {/* 보호된 라우트 - 마이페이지 */}
              <Route
                path="/my-page"
                element={
                  <ProtectedRoute>
                    <MyPage />
                  </ProtectedRoute>
                }
              />

              {/* 보호된 라우트 - 팀 페이지 */}
              <Route
                path="/team/:teamUuid"
                element={
                  <ProtectedRoute>
                    <TeamPage />
                  </ProtectedRoute>
                }
              />

              {/* 보호된 라우트 - 팀 가입 페이지 */}
              <Route
                path="/team/:teamUuid/invite"
                element={
                  <ProtectedRoute>
                    <InvitePage />
                  </ProtectedRoute>
                }
              />

              {/* 보호된 라우트 - 팀 설정 페이지 */}
              <Route
                path="/team/:teamUuid/setting"
                element={
                  <ProtectedRoute>
                    <SettingPage />
                  </ProtectedRoute>
                }
              />
            </Routes>
            </Suspense>
          </TeamsProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
