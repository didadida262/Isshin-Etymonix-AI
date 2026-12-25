import { cn } from '../lib/cn';

/** Compact spinner sharing the cyan/violet loading language. */
export function AppSpinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('relative inline-flex h-4 w-4 shrink-0 items-center justify-center', className)}
    >
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-cyan-300/20 border-t-cyan-300 border-r-cyan-300/70 motion-reduce:animate-none" />
      <span className="absolute inset-[3px] animate-[spin_1.15s_linear_infinite_reverse] rounded-full border border-violet-300/25 border-b-violet-300 motion-reduce:animate-none" />
    </span>
  );
}
