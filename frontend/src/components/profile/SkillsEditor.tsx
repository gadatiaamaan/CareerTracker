import { useState } from 'react';
import { boxInputCls } from '@/lib/formStyles';

interface SkillsEditorProps {
  skills: string[];
  onChange: (skills: string[]) => void;
}

/** Skill chips. Type and press Enter (or paste a comma-separated list) to add; click × to remove. */
export function SkillsEditor({ skills, onChange }: SkillsEditorProps) {
  const [draft, setDraft] = useState('');

  function add(text: string) {
    const existing = new Set(skills.map((s) => s.toLowerCase()));
    const added: string[] = [];
    for (const part of text.split(/[,\n]/)) {
      const skill = part.trim();
      if (skill && skill.length <= 100 && !existing.has(skill.toLowerCase())) {
        existing.add(skill.toLowerCase());
        added.push(skill);
      }
    }
    if (added.length) onChange([...skills, ...added]);
    setDraft('');
  }

  return (
    <div>
      {skills.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <li key={skill} className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary py-[3px] pl-2.5 pr-1 text-[12.5px] text-secondary-foreground">
              {skill}
              <button
                type="button"
                onClick={() => onChange(skills.filter((s) => s !== skill))}
                aria-label={`Remove ${skill}`}
                className="grid size-4 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-border hover:text-foreground"
              >
                <svg className="size-2.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        type="text"
        value={draft}
        onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add(draft);
          } else if (e.key === 'Backspace' && !draft && skills.length) {
            onChange(skills.slice(0, -1));
          }
        }}
        onBlur={() => draft.trim() && add(draft)}
        placeholder={skills.length ? 'Add another skill…' : 'Java, Spring Boot, PostgreSQL… (press Enter)'}
        aria-label="Add a skill"
        className={boxInputCls}
      />
    </div>
  );
}
