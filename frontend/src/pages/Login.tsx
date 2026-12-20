import { useState, type FormEvent } from 'react';
import { login } from '@/api/auth';
import { errorMessage } from '@/api/client';
import { boxInputCls, primaryButtonCls } from '@/lib/formStyles';

/** Sign-in for hosted deployments (shown only when the server has APP_PASSWORD set). */
export default function Login({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      await login(password);
      onSignedIn();
    } catch (err) {
      setError(errorMessage(err, 'Sign-in failed.'));
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-[360px] rounded-2xl border border-border bg-card p-7 shadow-[0_12px_40px_-16px_rgba(31,29,26,.25)]">
        <div className="mb-5 flex items-center gap-2.5 text-[15px] font-semibold">
          <div className="grid size-[22px] place-items-center rounded-[6px] bg-foreground font-mono text-[12px] text-background">M</div>
          MyCareerTrack
        </div>
        <h1 className="mb-1 text-[20px] font-semibold tracking-[-0.01em]">Sign in</h1>
        <p className="mb-5 text-[13px] text-muted-foreground">This is a private job search tracker.</p>
        <label className="mb-1.5 block text-[12.5px] font-medium text-secondary-foreground" htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={boxInputCls}
        />
        {error && <p role="alert" className="mt-2 text-[12.5px] text-destructive">{error}</p>}
        <button type="submit" disabled={busy || !password} className={`${primaryButtonCls} mt-5 w-full justify-center`}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
