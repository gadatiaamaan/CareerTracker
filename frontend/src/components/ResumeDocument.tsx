import { Fragment } from 'react';
import { parseResume, type ResumeBlock } from '@/lib/resume';

/**
 * Renders resume text (see `lib/resume.ts`) as a single-column, ATS-friendly document. Used for the preview on
 * Job Detail and for the print view; the `resume-*` classes in index.css control the printed page.
 */
export function ResumeDocument({ text }: { text: string }) {
  const blocks = parseResume(text);
  const elements: React.ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (key: string) => {
    if (bullets.length) {
      elements.push(
        <ul key={key} className="resume-bullets">
          {bullets.map((b, i) => <li key={i}>{b}</li>)}
        </ul>,
      );
      bullets = [];
    }
  };

  blocks.forEach((block: ResumeBlock, i) => {
    if (block.kind === 'bullet') {
      bullets.push(block.text);
      return;
    }
    flushBullets(`ul-${i}`);
    switch (block.kind) {
      case 'name': elements.push(<h1 key={i} className="resume-name">{block.text}</h1>); break;
      case 'section': elements.push(<h2 key={i} className="resume-section">{block.text}</h2>); break;
      case 'entry': elements.push(<h3 key={i} className="resume-entry">{block.text}</h3>); break;
      case 'line': elements.push(<p key={i} className="resume-line">{block.text}</p>); break;
      case 'gap': elements.push(<Fragment key={i} />); break;
    }
  });
  flushBullets('ul-end');

  return <div className="resume-document">{elements}</div>;
}
