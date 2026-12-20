import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import ServerStarting from './components/ServerStarting';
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

const RETRY_MS = 3_000;
const SHOW_STARTING_AFTER_MS = 1_500;
const GIVE_UP_AFTER_MS = 150_000;

/**
 * Shows the sign-in page when the server requires it (APP_PASSWORD set) and the session is missing or expired.
 * Until the server answers, keeps trying: a sleeping free host takes about a minute to wake.
 */
function AuthGate() {
  const [auth, setAuth] = useState<AuthStatus | null>(null);

  const [wait, setWait] = useState<'starting' | 'gaveUp' | null>(null);
  const [checkId, setCheckId] = useState(0);

  const refresh = useCallback(() => {
    setWait(null);
    setCheckId((id) => id + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let retry: number | undefined;
    const startedAt = Date.now();
    const slow = window.setTimeout(() => setWait('starting'), SHOW_STARTING_AFTER_MS);

    async function check() {
      try {
        const status = await getAuthStatus();
        if (!active) return;
        window.clearTimeout(slow);
        setWait(null);
        setAuth(status);
      } catch {
        if (!active) return;
        if (Date.now() - startedAt > GIVE_UP_AFTER_MS) setWait('gaveUp');
        else retry = window.setTimeout(check, RETRY_MS);
      }
    }
    void check();

    return () => {
      active = false;
      window.clearTimeout(slow);
      window.clearTimeout(retry);
    };
  }, [checkId]);

  useEffect(() => {
    const onUnauthorized = () => setAuth({ authEnabled: true, authenticated: false });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  if (!auth) return wait && <ServerStarting gaveUp={wait === 'gaveUp'} onRetry={refresh} />;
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
    <main className="mx-auto max-w-[1180px] px-8 py-16 text-center max-md:px-4">
      <h1 className="text-[22px] font-semibold">Page not found</h1>
      <p className="mt-2 text-[13.5px] text-muted-foreground">That page doesn’t exist. Use the navigation above to get back on track.</p>
    </main>
  );
}
