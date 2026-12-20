import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Layout primitives shared by the New/Edit Application and New/Edit Interview forms. */

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-8">
      <div className="mb-3.5 flex items-baseline justify-between">
        <h2 className="m-0 text-[13px] font-medium uppercase tracking-[0.06em] text-muted-foreground">{title}</h2>
        {aside && <span className="text-[12px] text-muted-foreground/60">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

export function FieldCard({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_0_rgba(31,29,26,.02),0_1px_2px_rgba(31,29,26,.03)]">
      {children}
    </div>
  );
}

/** A labelled form row. `children` occupies a single grid cell, so wrap multiple elements. */
export function Field({
  label, children, alignTop = false, error,
}: {
  label: ReactNode;
  children: ReactNode;
  alignTop?: boolean;
  error?: string;
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-[140px_1fr] gap-5 border-b border-border px-[22px] py-[14px] last:border-b-0 max-md:grid-cols-[minmax(0,1fr)] max-md:gap-1 max-md:px-4 max-md:py-3',
        alignTop ? 'items-start' : 'items-center',
      )}
    >
      <div className={cn('text-[13px] font-medium text-secondary-foreground', alignTop && 'md:pt-2.5')}>
        {label}
        {error && <div className="mt-0.5 text-[11.5px] font-normal text-red-500">{error}</div>}
      </div>
      {children}
    </div>
  );
}

export function ReqStar() {
  return <span className="ml-1 text-[12px] text-indigo">*</span>;
}

export function OptLabel() {
  return <span className="ml-1 text-[11.5px] font-normal text-muted-foreground/60">optional</span>;
}
