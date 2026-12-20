import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BROWSER_DEMO } from '@/api/client';
import { LoadSampleButton, RemoveSampleModal } from '@/components/SampleDataActions';
import { useAppInfo } from '@/hooks/useAppInfo';
import { secondaryButtonCls } from '@/lib/formStyles';

/**
 * Dashboard notice about whose data is shown: a welcome with a choice when the tracker is empty, and a reminder
 * (with a way out) while sample data is loaded.
 */
export function DataBanner({ onDataChanged, onError }: { onDataChanged: () => void; onError: (message: string) => void }) {
  const { info, refresh, publicDemo } = useAppInfo();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const data = info?.data;
  if (!data) return null;

  async function changed() {
    setConfirmRemove(false);
    await refresh();
    onDataChanged();
  }

  if (data.empty) {
    return (
      <section className="mb-9 rounded-[14px] border border-[#d8dafd] bg-gradient-to-b from-[#eef0ff] to-white px-6 py-5">
        <h2 className="m-0 text-[16px] font-semibold text-foreground">Welcome to MyCareerTrack</h2>
        <p className="mt-1 max-w-[680px] text-[13.5px] leading-[1.6] text-secondary-foreground">
          Start your own search by adding your first application and filling in your profile, or load a sample job search
          to see every feature first. You can remove the sample data later in one click, and anything you add is kept.
        </p>
        <div className="mt-3.5 flex flex-wrap gap-2.5">
          <Link to="/jobs/new" className={secondaryButtonCls}>Add an application</Link>
          <Link to="/profile" className={secondaryButtonCls}>Set up your profile</Link>
          <LoadSampleButton onLoaded={changed} onError={onError} />
        </div>
      </section>
    );
  }

  if (BROWSER_DEMO) {
    return (
      <section className="mb-7 flex items-center justify-between gap-4 max-md:flex-col max-md:items-start max-md:gap-2 rounded-[12px] border border-[#d8dafd] bg-[#eef0ff] px-4 py-3 text-[13.5px] text-[#3730a3]">
        <p className="m-0">
          This is a live demo with sample data, so feel free to change anything. It runs in your browser; the full
          app uses a Java Spring Boot API and PostgreSQL.
        </p>
        <a href="https://github.com/gadatiaamaan/MyCareerTrack" target="_blank" rel="noreferrer" className="shrink-0 text-[13px] font-medium text-[#3730a3] hover:underline">
          View the code
        </a>
      </section>
    );
  }

  if (!data.hasSampleData) return null;
  return (
    <>
      <section className="mb-7 flex items-center justify-between gap-4 max-md:flex-col max-md:items-start max-md:gap-2 rounded-[12px] border border-[#d8dafd] bg-[#eef0ff] px-4 py-3 text-[13.5px] text-[#3730a3]">
        <p className="m-0">
          {publicDemo
            ? 'This is a public demo with sample data. Changes are visible to everyone and reset on a schedule.'
            : <>You're exploring sample data. When you're ready to track your own search, remove it; anything you've added is kept.</>}
        </p>
        <div className="flex shrink-0 gap-3">
          <Link to="/settings" className="text-[13px] font-medium text-[#3730a3] hover:underline">Settings</Link>
          {!publicDemo && (
            <button type="button" onClick={() => setConfirmRemove(true)} className="cursor-pointer text-[13px] font-medium text-[#3730a3] hover:underline">
              Remove sample data
            </button>
          )}
        </div>
      </section>
      {confirmRemove && <RemoveSampleModal onClose={() => setConfirmRemove(false)} onRemoved={changed} />}
    </>
  );
}
