import { useState } from 'react';
import { deleteAllData, loadSampleData, removeSampleData, type DataSummary, type SampleRemovalResult } from '@/api/app';
import { errorMessage } from '@/api/client';
import { Spinner } from '@/components/Card';
import { Modal } from '@/components/Modal';
import { boxInputCls, primaryButtonCls, secondaryButtonCls } from '@/lib/formStyles';
import { cn } from '@/lib/utils';

/** Loads the sample job search. Used by the empty Dashboard and by Settings. */
export function LoadSampleButton({ onLoaded, onError, className }: {
  onLoaded: (data: DataSummary) => void;
  onError: (message: string) => void;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    try {
      onLoaded(await loadSampleData());
    } catch (err) {
      onError(errorMessage(err, 'Could not load the sample data.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" onClick={load} disabled={busy} className={cn(primaryButtonCls, className)}>
      {busy && <Spinner />}
      {busy ? 'Loading…' : 'Load sample data'}
    </button>
  );
}

/** Confirms, then deletes only the sample rows. Anything the user added is kept. */
export function RemoveSampleModal({ onClose, onRemoved }: {
  onClose: () => void;
  onRemoved: (result: SampleRemovalResult) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function remove() {
    setBusy(true);
    setError(null);
    try {
      onRemoved(await removeSampleData());
    } catch (err) {
      setError(errorMessage(err, 'Could not remove the sample data.'));
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Remove sample data?"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButtonCls}>Cancel</button>
          <button type="button" onClick={remove} disabled={busy} className={primaryButtonCls}>
            {busy && <Spinner />} Remove sample data
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-2.5 text-[13.5px] leading-[1.6] text-secondary-foreground">
        <p>This deletes the sample jobs, companies, and profile (Morgan Ellis), along with their interviews and notes.</p>
        <p>
          <strong className="font-medium text-foreground">Anything you added is kept</strong>: your own jobs and companies,
          notes and interviews you added to them, and profile entries you created. A sample company you've added a job to is
          kept too, and the sample profile is kept if you've edited it.
        </p>
        {error && <p role="alert" className="text-[#94352a]">{error}</p>}
      </div>
    </Modal>
  );
}

/** Deletes everything after the user types DELETE. */
export function DeleteAllModal({ data, onClose, onDeleted }: {
  data: DataSummary | null;
  onClose: () => void;
  onDeleted: (data: DataSummary) => void;
}) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = typed.trim() === 'DELETE';

  async function run() {
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      onDeleted(await deleteAllData(typed.trim()));
    } catch (err) {
      setError(errorMessage(err, 'Could not delete the data.'));
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Delete all data?"
      subtitle="This can't be undone."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButtonCls}>Cancel</button>
          <button
            type="button"
            onClick={run}
            disabled={!confirmed || busy}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#b3261e] px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#8f1e18] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Spinner />} Delete everything
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-[13.5px] leading-[1.6] text-secondary-foreground">
        <p>
          Every job, company, interview, note, and your whole profile will be deleted
          {data && !data.empty && <> ({data.jobs} jobs, {data.companies} companies, {data.interviews} interviews, {data.notes} notes, {data.profileEntries} profile entries)</>}.
          Sample data and your own data alike.
        </p>
        <p>To keep a copy of your applications first, use <strong className="font-medium text-foreground">Export CSV</strong> on All Jobs.</p>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-medium text-foreground">Type DELETE to confirm</span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void run(); }}
            autoComplete="off"
            spellCheck={false}
            className={cn(boxInputCls, 'font-mono')}
            aria-label="Type DELETE to confirm"
          />
        </label>
        {error && <p role="alert" className="text-[#94352a]">{error}</p>}
      </div>
    </Modal>
  );
}
