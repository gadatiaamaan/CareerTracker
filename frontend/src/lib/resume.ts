/**
 * Tailored resumes are plain text with a small Markdown subset (written by the backend's ResumeFormatter,
 * then editable by the user):
 *
 *   # Name            → the name
 *   ## Section        → a section heading
 *   ### Title — Org   → an entry heading
 *   - text            → a bullet
 *   anything else     → a plain line
 *
 * Parsing into blocks lets the app render a clean printable document without ever injecting HTML.
 */
export type ResumeBlock =
  | { kind: 'name'; text: string }
  | { kind: 'section'; text: string }
  | { kind: 'entry'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'line'; text: string }
  | { kind: 'gap' };

export function parseResume(text: string): ResumeBlock[] {
  const blocks: ResumeBlock[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      if (blocks.length && blocks[blocks.length - 1].kind !== 'gap') blocks.push({ kind: 'gap' });
      continue;
    }
    const match = /^(#{1,3})\s+(.*)$/.exec(line.trim());
    if (match) {
      const kind = match[1].length === 1 ? 'name' : match[1].length === 2 ? 'section' : 'entry';
      blocks.push({ kind, text: match[2] });
    } else if (/^\s*[-*•]\s+/.test(line)) {
      blocks.push({ kind: 'bullet', text: line.replace(/^\s*[-*•]\s+/, '') });
    } else {
      blocks.push({ kind: 'line', text: line.trim() });
    }
  }
  return blocks;
}
