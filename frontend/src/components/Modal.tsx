import { useEffect, useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ModalProps {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Tailwind width class; defaults to 560px. */
  widthClass?: string;
}

/** Dialog shell: backdrop, header with close button, scrolling body, and footer. Escape closes it. */
export function Modal({ title, subtitle, onClose, children, footer, widthClass = 'w-[560px]' }: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative z-10 flex max-h-[calc(100dvh-48px)] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-[#ddd7c7] bg-card shadow-[0_24px_64px_-16px_rgba(31,29,26,.30),0_8px_24px_-8px_rgba(31,29,26,.16)]',
          widthClass,
        )}
      >
        <header className="flex items-start justify-between gap-3 px-6 pb-1.5 pt-[22px] max-md:px-4">
          <div>
            <h2 id={titleId} className="text-[18px] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
            {subtitle && <p className="mt-1 text-[13px] text-muted-foreground">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-[30px] shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </header>
        <div className="overflow-y-auto px-6 pb-2 pt-4 max-md:px-4">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-secondary px-6 py-4 max-md:px-4 max-md:py-3">{footer}</footer>
        )}
      </div>
    </div>
  );
}

/** Label + control stack used inside modals. */
export function ModalField({ label, hint, children, className }: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('mb-4 block', className)}>
      <span className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-secondary-foreground">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11.5px] text-muted-foreground">{hint}</span>}
    </label>
  );
}
