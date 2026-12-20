import { cn } from '@/lib/utils';
import type { Toast } from '@/hooks/useToasts';

export function ToastStack({ toasts }: { toasts: Toast[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-6 right-6 z-[60] flex flex-col gap-2 max-md:bottom-4 max-md:left-4 max-md:right-4" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'flex items-center gap-3 rounded-[12px] border px-4 py-3 text-[13.5px] font-medium shadow-lg',
            toast.type === 'success'
              ? 'border-[#b7e4c7] bg-[#eefbf3] text-[#1a6637]'
              : 'border-[#f1cfc6] bg-[#fbeae6] text-[#7a2f27]',
          )}
        >
          {toast.type === 'success' ? (
            <svg className="size-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8l3.5 3.5L13 4" />
            </svg>
          ) : (
            <svg className="size-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8" cy="8" r="6" /><path d="M8 5v3.5M8 11h.01" />
            </svg>
          )}
          {toast.message}
        </div>
      ))}
    </div>
  );
}
