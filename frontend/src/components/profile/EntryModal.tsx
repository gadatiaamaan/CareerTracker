import { useState } from 'react';
import type { ProfileEntry, ProfileEntryInput, ProfileSection } from '@/api/profile';
import { createEntry, updateEntry } from '@/api/profile';
import { errorMessage } from '@/api/client';
import { Modal, ModalField } from '@/components/Modal';
import { boxInputCls, boxTextareaCls, primaryButtonCls, secondaryButtonCls } from '@/lib/formStyles';
import { fromMonthInput, toMonthInput } from '@/lib/dates';
import { SECTION_META, SECTIONS } from '@/lib/profile';

interface EntryModalProps {
  /** The entry to edit, or null to add one to `section`. */
  entry: ProfileEntry | null;
  section: ProfileSection;
  onClose: () => void;
  onSaved: (entry: ProfileEntry) => void;
}

/** Adds or edits one experience, project, education, certification, or volunteer entry. */
export function EntryModal({ entry, section: initialSection, onClose, onSaved }: EntryModalProps) {
  const [section, setSection] = useState<ProfileSection>(entry?.section ?? initialSection);
  const [title, setTitle] = useState(entry?.title ?? '');
  const [organization, setOrganization] = useState(entry?.organization ?? '');
  const [location, setLocation] = useState(entry?.location ?? '');
  const [start, setStart] = useState(toMonthInput(entry?.startDate));
  const [end, setEnd] = useState(toMonthInput(entry?.endDate));
  const [current, setCurrent] = useState(entry?.current ?? false);
  const [description, setDescription] = useState(entry?.description ?? '');
  const [url, setUrl] = useState(entry?.url ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const meta = SECTION_META[section];

  async function save() {
    if (!title.trim()) {
      setError(`${meta.titleLabel} is required.`);
      return;
    }
    if (start && end && !current && end < start) {
      setError('The end date is before the start date.');
      return;
    }
    const body: ProfileEntryInput = {
      section,
      title: title.trim(),
      organization: organization.trim() || null,
      location: location.trim() || null,
      startDate: fromMonthInput(start),
      endDate: current ? null : fromMonthInput(end),
      current: meta.canBeCurrent && current,
      description: description.trim() || null,
      url: url.trim() || null,
    };
    setSaving(true);
    setError(null);
    try {
      onSaved(entry ? await updateEntry(entry.id, body) : await createEntry(body));
    } catch (err) {
      setError(errorMessage(err, 'Failed to save. Please try again.'));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={entry ? `Edit ${meta.singular}` : `Add ${meta.singular}`}
      subtitle="Tailored resumes are built only from what you enter here."
      onClose={onClose}
      widthClass="w-[620px]"
      footer={
        <>
          {error && <span role="alert" className="mr-auto text-[12.5px] text-destructive">{error}</span>}
          <button type="button" onClick={onClose} className={secondaryButtonCls}>Cancel</button>
          <button type="button" onClick={save} disabled={saving} className={primaryButtonCls}>
            {saving ? 'Saving…' : entry ? 'Save changes' : 'Add'}
          </button>
        </>
      }
    >
      {entry && (
        <ModalField label="Section">
          <select value={section} onChange={(e) => setSection(e.target.value as ProfileSection)} className={boxInputCls}>
            {SECTIONS.map((s) => <option key={s} value={s}>{SECTION_META[s].label}</option>)}
          </select>
        </ModalField>
      )}
      <div className="grid grid-cols-2 gap-x-4 max-sm:grid-cols-1">
        <ModalField label={<>{meta.titleLabel} <span className="text-indigo">*</span></>}>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={meta.titlePlaceholder} maxLength={255} className={boxInputCls} />
        </ModalField>
        <ModalField label={meta.orgLabel}>
          <input value={organization} onChange={(e) => setOrganization(e.target.value)} maxLength={255} className={boxInputCls} />
        </ModalField>
        <ModalField label={meta.startLabel}>
          <input type="month" value={start} onChange={(e) => setStart(e.target.value)} className={boxInputCls} />
        </ModalField>
        <ModalField label={meta.endLabel}>
          <input type="month" value={current ? '' : end} disabled={current} onChange={(e) => setEnd(e.target.value)} className={boxInputCls} />
        </ModalField>
      </div>
      {meta.canBeCurrent && (
        <label className="-mt-2 mb-4 flex cursor-pointer items-center gap-2 text-[13px] text-secondary-foreground">
          <input type="checkbox" checked={current} onChange={(e) => setCurrent(e.target.checked)} className="size-4 accent-[var(--indigo)]" />
          {section === 'EDUCATION' ? 'I’m currently studying here' : 'I currently do this'}
        </label>
      )}
      <div className="grid grid-cols-2 gap-x-4 max-sm:grid-cols-1">
        <ModalField label="Location">
          <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Austin, TX or Remote" maxLength={255} className={boxInputCls} />
        </ModalField>
        <ModalField label="Link">
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" maxLength={2048} className={boxInputCls} />
        </ModalField>
      </div>
      <ModalField label="Description" hint="Each line becomes one resume bullet.">
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={meta.descriptionPlaceholder} rows={6} maxLength={5000} className={boxTextareaCls} />
      </ModalField>
    </Modal>
  );
}
