import { useEffect, useState } from 'react';
import {
  deleteEntry, getProfile, reorderSection, updateProfile,
  type ImportResult, type Profile as ProfileData, type ProfileEntry, type ProfileInput, type ProfileSection,
} from '@/api/profile';
import { errorMessage } from '@/api/client';
import { Card, CardHead, CardLink } from '@/components/Card';
import { ModalField } from '@/components/Modal';
import { ToastStack } from '@/components/ToastStack';
import { EntryModal } from '@/components/profile/EntryModal';
import { ImportModal } from '@/components/profile/ImportModal';
import { SkillsEditor } from '@/components/profile/SkillsEditor';
import { useToasts } from '@/hooks/useToasts';
import { boxInputCls, boxTextareaCls, primaryButtonCls, secondaryButtonCls } from '@/lib/formStyles';
import { entryDates, profileChecklist, SECTION_META, SECTIONS } from '@/lib/profile';
import { cn } from '@/lib/utils';

type EditorState = { entry: ProfileEntry | null; section: ProfileSection } | null;

function toInput(p: ProfileData): ProfileInput {
  return {
    fullName: p.fullName, headline: p.headline, email: p.email, phone: p.phone, location: p.location,
    linkedinUrl: p.linkedinUrl, githubUrl: p.githubUrl, websiteUrl: p.websiteUrl, summary: p.summary,
    skills: p.skills, weeklyGoal: p.weeklyGoal,
  };
}

const CONTACT_FIELDS: { key: keyof ProfileInput; label: string; placeholder: string; type?: string; autoComplete: string }[] = [
  { key: 'fullName', label: 'Full name', placeholder: 'Your name', autoComplete: 'name' },
  { key: 'headline', label: 'Headline', placeholder: 'Senior Backend Engineer · Java, Spring Boot', autoComplete: 'organization-title' },
  { key: 'email', label: 'Email', placeholder: 'you@example.com', type: 'email', autoComplete: 'email' },
  { key: 'phone', label: 'Phone', placeholder: '(555) 123-4567', type: 'tel', autoComplete: 'tel' },
  { key: 'location', label: 'Location', placeholder: 'City, State', autoComplete: 'address-level2' },
  { key: 'linkedinUrl', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/…', type: 'url', autoComplete: 'off' },
  { key: 'githubUrl', label: 'GitHub', placeholder: 'https://github.com/…', type: 'url', autoComplete: 'off' },
  { key: 'websiteUrl', label: 'Website', placeholder: 'https://…', type: 'url', autoComplete: 'url' },
];

export default function Profile() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [draft, setDraft] = useState<ProfileInput | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editor, setEditor] = useState<EditorState>(null);
  const [importing, setImporting] = useState(false);
  const { toasts, showToast } = useToasts();

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((p) => { if (!cancelled) { setProfile(p); setDraft(toInput(p)); } })
      .catch((err) => { if (!cancelled) setLoadError(errorMessage(err, 'Failed to load your profile.')); });
    return () => { cancelled = true; };
  }, []);

  if (loadError) {
    return <main className="mx-auto max-w-[1180px] px-8 py-7 text-[14px] text-[#94352a] max-md:px-4">{loadError}</main>;
  }
  if (!profile || !draft) {
    return <main className="mx-auto max-w-[1180px] px-8 py-7 text-[14px] text-muted-foreground max-md:px-4">Loading…</main>;
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(toInput(profile));
  const checklist = profileChecklist(profile);
  const completed = checklist.filter((c) => c.done).length;

  function setField<K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  }

  async function saveBasics() {
    if (!draft) return;
    setSaving(true);
    try {
      const cleaned = Object.fromEntries(
        Object.entries(draft).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]),
      ) as ProfileInput;
      const saved = await updateProfile(cleaned);
      setProfile(saved);
      setDraft(toInput(saved));
      showToast('success', 'Profile saved.');
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to save your profile.'));
    } finally {
      setSaving(false);
    }
  }

  function entrySaved(saved: ProfileEntry) {
    setProfile((p) => {
      if (!p) return p;
      const exists = p.entries.some((e) => e.id === saved.id);
      return { ...p, entries: exists ? p.entries.map((e) => (e.id === saved.id ? saved : e)) : [...p.entries, saved] };
    });
    setEditor(null);
    showToast('success', 'Saved.');
  }

  async function removeEntry(entry: ProfileEntry) {
    if (!window.confirm(`Delete “${entry.title}”? This cannot be undone.`)) return;
    try {
      await deleteEntry(entry.id);
      setProfile((p) => (p ? { ...p, entries: p.entries.filter((e) => e.id !== entry.id) } : p));
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to delete.'));
    }
  }

  async function move(section: ProfileSection, index: number, delta: -1 | 1) {
    if (!profile) return;
    const inSection = profile.entries.filter((e) => e.section === section);
    const target = index + delta;
    if (target < 0 || target >= inSection.length) return;
    const reordered = [...inSection];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    const others = profile.entries.filter((e) => e.section !== section);
    setProfile({ ...profile, entries: [...others, ...reordered] });
    try {
      await reorderSection(section, reordered.map((e) => e.id));
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to reorder.'));
      setProfile(profile);
    }
  }

  function imported(result: ImportResult) {
    setProfile(result.profile);
    setDraft(toInput(result.profile));
    setImporting(false);
    const parts = [
      `${result.entriesAdded} ${result.entriesAdded === 1 ? 'entry' : 'entries'} added`,
      result.skillsAdded > 0 && `${result.skillsAdded} skills added`,
      result.entriesSkipped > 0 && `${result.entriesSkipped} already in your profile`,
    ].filter(Boolean);
    showToast('success', `Imported: ${parts.join(', ')}.`);
  }

  return (
    <main className="mx-auto max-w-[1180px] px-8 py-7 pb-28 max-md:px-4">
      <div className="mb-6 flex items-end justify-between gap-6 max-md:flex-col max-md:items-start max-md:gap-4">
        <div>
          <h1 className="m-0 text-[28px] font-semibold tracking-[-0.02em] text-foreground">Profile</h1>
          <p className="mt-1 max-w-[640px] text-[13.5px] text-muted-foreground">
            Your experience, education, and skills. MyCareerTrack uses them to tailor resumes and cover letters, and never adds anything that isn’t here.
          </p>
        </div>
        <button type="button" onClick={() => setImporting(true)} className={secondaryButtonCls}>
          <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 2v8M5 7l3 3 3-3M3 12.5h10" />
          </svg>
          Import from resume or LinkedIn
        </button>
      </div>

      <div className="grid grid-cols-[1fr_360px] items-start gap-6 max-lg:grid-cols-[minmax(0,1fr)]">
        {/* Sections */}
        <div className="flex flex-col gap-5">
          {SECTIONS.map((section) => {
            const meta = SECTION_META[section];
            const entries = profile.entries.filter((e) => e.section === section);
            return (
              <Card key={section}>
                <CardHead
                  title={meta.label}
                  count={entries.length}
                  action={<CardLink onClick={() => setEditor({ entry: null, section })} label={`Add ${meta.singular}`}>+ Add</CardLink>}
                />
                {entries.length === 0 ? (
                  <div className="px-[22px] pb-5 text-[13px] italic text-muted-foreground">No {meta.label.toLowerCase()} yet.</div>
                ) : (
                  <ul className="m-0 list-none px-[22px] pb-2">
                    {entries.map((entry, i) => (
                      <li key={entry.id} className="group grid grid-cols-[1fr_auto] gap-4 max-sm:grid-cols-[minmax(0,1fr)] max-sm:gap-1.5 border-t border-border py-3.5 first:border-t-0 first:pt-0">
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-foreground">
                            {entry.title}
                            {entry.organization && <span className="font-normal text-secondary-foreground"> · {entry.organization}</span>}
                          </div>
                          <div className="text-[12.5px] text-muted-foreground">
                            {[entryDates(entry), entry.location].filter(Boolean).join(' · ') || 'No dates'}
                          </div>
                          {entry.description && (
                            <div className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-[13px] leading-[1.55] text-secondary-foreground">{entry.description}</div>
                          )}
                        </div>
                        <div className="flex items-start gap-0.5 max-sm:-ml-1.5 opacity-60 transition-opacity pointer-coarse:opacity-100 group-hover:opacity-100 focus-within:opacity-100">
                          <IconButton label={`Move ${entry.title} up`} disabled={i === 0} onClick={() => move(section, i, -1)} path="M8 12V4M4.5 7.5L8 4l3.5 3.5" />
                          <IconButton label={`Move ${entry.title} down`} disabled={i === entries.length - 1} onClick={() => move(section, i, 1)} path="M8 4v8M4.5 8.5L8 12l3.5-3.5" />
                          <IconButton label={`Edit ${entry.title}`} onClick={() => setEditor({ entry, section })} path="M3 13h2.5L13 5.5 10.5 3 3 10.5z" />
                          <IconButton label={`Delete ${entry.title}`} onClick={() => removeEntry(entry)} path="M3 4.5h10M6.5 4.5V3h3v1.5M5 4.5l.5 8.5h5l.5-8.5" danger />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>

        {/* Sidebar */}
        <aside className="flex flex-col gap-5">
          <Card>
            <CardHead title="Profile strength" subtitle={`${completed} of ${checklist.length} complete`} />
            <div className="px-[22px] pb-4">
              <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-indigo transition-[width]" style={{ width: `${(completed / checklist.length) * 100}%` }} />
              </div>
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[12.5px]">
                {checklist.map((c) => (
                  <li key={c.label} className={cn('flex items-center gap-2', c.done ? 'text-secondary-foreground' : 'text-muted-foreground')}>
                    <span className={cn('grid size-4 place-items-center rounded-full text-[10px]', c.done ? 'bg-[#d8f5e7] text-[#1a6637]' : 'border border-border')}>
                      {c.done ? '✓' : ''}
                    </span>
                    {c.label}
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <Card>
            <CardHead title="About you" subtitle="Contact details appear on resumes but are never sent to the AI." />
            <div className="px-[22px] pb-3">
              {CONTACT_FIELDS.map((f) => (
                <ModalField key={f.key} label={f.label} className="mb-3">
                  <input
                    type={f.type ?? 'text'}
                    value={(draft[f.key] as string | null) ?? ''}
                    onChange={(e) => setField(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    autoComplete={f.autoComplete}
                    className={boxInputCls}
                  />
                </ModalField>
              ))}
              <ModalField label="Summary" className="mb-3" hint="2–3 sentences about what you do best.">
                <textarea value={draft.summary ?? ''} onChange={(e) => setField('summary', e.target.value)} rows={4} maxLength={5000} className={boxTextareaCls} />
              </ModalField>
            </div>
          </Card>

          <Card>
            <CardHead title="Skills" count={draft.skills.length} subtitle="Tailored resumes only list skills from here." />
            <div className="px-[22px] pb-5">
              <SkillsEditor skills={draft.skills} onChange={(skills) => setField('skills', skills)} />
            </div>
          </Card>

          <Card>
            <CardHead title="Weekly goal" subtitle="Applications per week, tracked on the dashboard." />
            <div className="flex items-center gap-3 px-[22px] pb-5">
              <input
                type="number"
                min={0}
                max={100}
                value={draft.weeklyGoal}
                onChange={(e) => setField('weeklyGoal', Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                aria-label="Applications per week"
                className={cn(boxInputCls, 'w-24')}
              />
              <span className="text-[13px] text-muted-foreground">applications / week</span>
            </div>
          </Card>
        </aside>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
          <div className="flex items-center gap-4 rounded-[14px] border border-border bg-card px-5 py-3 shadow-[0_12px_32px_-12px_rgba(31,29,26,.35)]">
            <span className="text-[13px] text-secondary-foreground">You have unsaved changes.</span>
            <button type="button" onClick={() => setDraft(toInput(profile))} className={secondaryButtonCls}>Discard</button>
            <button type="button" onClick={saveBasics} disabled={saving} className={primaryButtonCls}>{saving ? 'Saving…' : 'Save profile'}</button>
          </div>
        </div>
      )}

      {editor && (
        <EntryModal entry={editor.entry} section={editor.section} onClose={() => setEditor(null)} onSaved={entrySaved} />
      )}
      {importing && <ImportModal onClose={() => setImporting(false)} onImported={imported} />}
      <ToastStack toasts={toasts} />
    </main>
  );
}

function IconButton({ label, onClick, path, disabled, danger }: {
  label: string;
  onClick: () => void;
  path: string;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        'grid size-7 cursor-pointer place-items-center rounded-[7px] text-muted-foreground transition-colors hover:bg-secondary disabled:cursor-default disabled:opacity-30',
        danger ? 'hover:text-[#94352a]' : 'hover:text-foreground',
      )}
    >
      <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
}
