import { useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';

interface WordTotalBadgeProps {
  total: number;
  collectedLabel: string;
  wordsLabel: string;
  locale: string;
}

const COUNT_MS = 1400;

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

export function WordTotalBadge({
  total,
  collectedLabel,
  wordsLabel,
  locale,
}: WordTotalBadgeProps) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(reduceMotion ? total : 0);

  useEffect(() => {
    if (total <= 0) {
      setShown(0);
      return;
    }
    if (reduceMotion) {
      setShown(total);
      return;
    }

    setShown(0);
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / COUNT_MS);
      setShown(Math.round(total * easeOutCubic(t)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [total, reduceMotion]);

  if (total <= 0) return null;
  const totalLabel = total.toLocaleString(locale);
  const shownLabel = shown.toLocaleString(locale);

  return (
    <div
      className="ml-auto flex shrink-0 items-baseline gap-1.5 rounded-xl border border-cyan-300/35 bg-gradient-to-br from-cyan-400/15 via-zinc-950/70 to-violet-500/15 px-2.5 py-1 shadow-[0_0_22px_rgba(34,211,238,0.28)] sm:gap-2 sm:px-3.5 sm:py-1.5"
      aria-label={`${collectedLabel} ${totalLabel} ${wordsLabel}`}
    >
      <span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-200/80 sm:inline">
        {collectedLabel}
      </span>
      <span className="font-display text-xl font-bold tabular-nums tracking-tight text-[rgb(255,214,64)] drop-shadow-[0_0_14px_rgba(255,196,48,0.95)] sm:text-2xl md:text-[28px]">
        {shownLabel}
      </span>
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-200/75 sm:text-[11px]">
        {wordsLabel}
      </span>
    </div>
  );
}
