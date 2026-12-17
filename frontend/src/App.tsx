import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import { getAuthStatus, type AuthStatus } from './api/auth';
import { UNAUTHORIZED_EVENT } from './api/client';
import { AppInfoProvider } from '@/components/AppInfoProvider';

const AllJobs = lazy(() => import('./pages/AllJobs'));
const Settings = lazy(() => import('./pages/Settings'));
const NewApplication = lazy(() => import('./pages/NewApplication'));
const JobDetail = lazy(() => import('./pages/JobDetail'));
const EditJob = lazy(() => import('./pages/EditJob'));
const Companies = lazy(() => import('./pages/Companies'));
const Interviews = lazy(() => import('./pages/Interviews'));
const NewInterview = lazy(() => import('./pages/NewInterview'));
const EditInterview = lazy(() => import('./pages/EditInterview'));
const InterviewDetail = lazy(() => import('./pages/InterviewDetail'));
const ArchivedJobs = lazy(() => import('./pages/ArchivedJobs'));
const Profile = lazy(() => import('./pages/Profile'));
const ResumePrint = lazy(() => import('./pages/ResumePrint'));

export default function App() {
  return (
    <BrowserRouter>
      <AuthGate />
    </BrowserRouter>
  );
}

/** Shows the sign-in page when the server requires it (APP_PASSWORD set) and the session is missing or expired. */
function AuthGate() {
  const [auth, setAuth] = useState<AuthStatus | null>(null);

  const refresh = useCallback(() => {
    getAuthStatus()
      .then(setAuth)
      // If the status check itself fails, let the pages report the problem.
      .catch(() => setAuth({ authEnabled: false, authenticated: true }));
  }, []);

  useEffect(() => {
    refresh();
    const onUnauthorized = () => setAuth({ authEnabled: true, authenticated: false });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [refresh]);

  if (!auth) return null;
  if (!auth.authenticated) return <Login onSignedIn={refresh} />;
  return <AppRoutes authEnabled={auth.authEnabled} onSignedOut={refresh} />;
}

function AppRoutes({ authEnabled, onSignedOut }: { authEnabled: boolean; onSignedOut: () => void }) {
  const { pathname } = useLocation();
  const isPrintView = /^\/jobs\/[^/]+\/resume$/.test(pathname);
  return (
    <AppInfoProvider>
      {!isPrintView && <Navbar authEnabled={authEnabled} onSignedOut={onSignedOut} />}
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/jobs" element={<AllJobs />} />
        <Route path="/jobs/new" element={<NewApplication />} />
        <Route path="/jobs/archived" element={<ArchivedJobs />} />
        <Route path="/jobs/:id" element={<JobDetail />} />
        <Route path="/jobs/:id/edit" element={<EditJob />} />
        <Route path="/jobs/:id/resume" element={<ResumePrint />} />
        <Route path="/companies" element={<Companies />} />
        <Route path="/interviews" element={<Interviews />} />
        <Route path="/interviews/new" element={<NewInterview />} />
        <Route path="/interviews/:id" element={<InterviewDetail />} />
        <Route path="/interviews/:id/edit" element={<EditInterview />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </AppInfoProvider>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-[1180px] px-8 py-16 text-center">
      <h1 className="text-[22px] font-semibold">Page not found</h1>
      <p className="mt-2 text-[13.5px] text-muted-foreground">That page doesn’t exist. Use the navigation above to get back on track.</p>
    </main>
  );
}
