import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { aiDisabledReason, useAppInfo } from '@/hooks/useAppInfo';

/** The rounded content card used on detail pages and the profile. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <article className={cn(
      'overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]',
      className,
    )}>
      {children}
    </article>
  );
}

export function CardHead({ title, count, subtitle, action }: {
  title: ReactNode;
  count?: number;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-3 px-[22px] pb-3.5 pt-[18px]">
      <div className="min-w-0">
        <h2 className="m-0 flex items-center gap-2.5 text-[14.5px] font-semibold tracking-[-0.005em] text-foreground">
          {title}
          {count !== undefined && (
            <span className="rounded-[6px] border border-border bg-background px-1.5 py-px font-mono text-[11.5px] font-normal text-muted-foreground">
              {count}
            </span>
          )}
        </h2>
        {subtitle && <p className="mt-1 text-[12.5px] text-muted-foreground">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-1 max-md:shrink max-md:flex-wrap max-md:justify-end">{action}</div>}
    </header>
  );
}

export function CardLink({ children, onClick, disabled, label }: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  /** Accessible name when the visible text is not descriptive enough. */
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-2 py-1 text-[12.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** A small indigo action button for AI features ("Generate", "Analyze"). */
/** A button that runs an AI action. Disabled, with the reason as its tooltip, when AI isn't available. */
export function AiButton({ children, onClick, busy, busyLabel, disabled }: {
  children: ReactNode;
  onClick: () => void;
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
}) {
  const { aiEnabled, publicDemo } = useAppInfo();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || disabled || !aiEnabled}
      title={aiEnabled ? undefined : aiDisabledReason(publicDemo)}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-indigo/25 bg-indigo/[0.06] px-2.5 py-1 text-[12.5px] font-medium text-indigo transition-colors hover:bg-indigo/[0.12] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? <Spinner /> : <SparkleIcon />}
      {busy ? busyLabel ?? 'Working…' : children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('size-3.5 animate-spin', className)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M8 2a6 6 0 1 0 6 6" strokeLinecap="round" />
    </svg>
  );
}

export function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg className={cn('size-3.5', className)} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 1.5l1.3 3.7L13 6.5l-3.7 1.3L8 11.5 6.7 7.8 3 6.5l3.7-1.3L8 1.5zM12.5 10.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6.6-1.6z" />
    </svg>
  );
}
