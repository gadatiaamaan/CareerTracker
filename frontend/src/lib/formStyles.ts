import { cn } from '@/lib/utils';

/** Inline-edit text input used by the job and interview forms. */
export const fieldInputCls = (hasError = false) =>
  cn(
    'w-full rounded-[8px] border border-transparent bg-transparent px-3 py-2 text-[14px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/50',
    'hover:bg-[#fbfaf6] focus:border-indigo focus:bg-white focus:ring-[3px] focus:ring-indigo/10',
    hasError && 'border-red-400 ring-[3px] ring-red-400/10',
  );

/** Inline-edit textarea used by the job and interview forms. */
export const textareaCls =
  'w-full resize-y rounded-[8px] border border-transparent bg-transparent px-3 py-2.5 text-[14px] leading-[1.55] text-foreground outline-none transition-colors placeholder:text-muted-foreground/50 hover:bg-[#fbfaf6] focus:border-indigo focus:bg-white focus:ring-[3px] focus:ring-indigo/10';

/** Bordered input used in modals and the profile page. */
export const boxInputCls =
  'w-full rounded-[9px] border border-[#ddd7c7] bg-card px-3 py-[9px] text-[13.5px] text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/50 focus:border-indigo focus:ring-[3px] focus:ring-indigo/10 disabled:bg-secondary disabled:text-muted-foreground';

/** Bordered textarea used in modals and the profile page. */
export const boxTextareaCls = cn(boxInputCls, 'resize-y leading-[1.55]');

/** Primary and secondary buttons for page-level actions. */
export const primaryButtonCls =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] bg-foreground px-3.5 py-2 text-[13px] font-medium text-background transition-colors hover:bg-[#2d2a26] disabled:cursor-not-allowed disabled:opacity-60';
export const secondaryButtonCls =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#ddd7c7] bg-card px-3.5 py-2 text-[13px] font-medium text-secondary-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60';
