import { motion } from 'framer-motion';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useGameSessionOptional } from '../context/GameSessionContext';
import { getScoreboardUi } from '../lib/chatUiI18n';
import { cn } from '../lib/cn';

type ScoreboardProps = {
  /** 嵌入判官面板内（紧凑） */
  embedded?: boolean;
};

export function Scoreboard({ embedded = false }: ScoreboardProps) {
  const { lang } = useAppLanguage();
  const t = getScoreboardUi(lang);
  const game = useGameSessionOptional();
  if (!game?.active) return null;

  const { round, maxRounds, correct, wrong, lastVerdict } = game;

  if (embedded) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex min-w-0 shrink flex-nowrap items-center gap-1.5"
      >
        <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400">
          {t.round(round, maxRounds)}
        </span>
        <span className="rounded-md border border-emerald-500/25 bg-emerald-950/40 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
          {t.correct(correct)}
        </span>
        <span className="rounded-md border border-rose-500/25 bg-rose-950/40 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
          {t.wrong(wrong)}
        </span>
        {lastVerdict && (
          <motion.span
            key={lastVerdict}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={cn(
              'rounded-md px-1.5 py-0.5 text-[10px] font-bold',
              lastVerdict === '正确'
                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                : 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40'
            )}
          >
            {t.lastVerdict(lastVerdict)}
          </motion.span>
        )}
      </motion.div>
    );
  }

  const chip =
    'inline-flex h-11 min-w-[4.25rem] flex-col items-center justify-center rounded-xl border px-2.5 font-semibold tabular-nums tracking-wide md:h-12 md:min-w-[4.75rem] md:px-3';

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-wrap items-center justify-end gap-1.5 md:gap-2"
    >
      <span
        className={cn(
          chip,
          'border-cyan-400/55 bg-gradient-to-b from-cyan-800/75 to-cyan-950/95 text-cyan-50',
          'shadow-[0_0_22px_-6px_rgba(34,211,238,0.55)]'
        )}
        aria-label={t.round(round, maxRounds)}
      >
        <span className="text-[9px] font-medium uppercase leading-none text-cyan-200/70 md:text-[10px]">
          {lang === 'zh' ? '轮次' : 'Round'}
        </span>
        <span className="mt-0.5 text-sm font-bold leading-none md:text-base">
          {round}/{maxRounds}
        </span>
      </span>
      <span
        className={cn(
          chip,
          'border-emerald-400/55 bg-gradient-to-b from-emerald-800/75 to-emerald-950/95 text-emerald-50',
          'shadow-[0_0_22px_-6px_rgba(52,211,153,0.5)]'
        )}
        aria-label={t.correct(correct)}
      >
        <span className="text-[9px] font-medium uppercase leading-none text-emerald-200/70 md:text-[10px]">
          {lang === 'zh' ? '正确' : 'Correct'}
        </span>
        <span className="mt-0.5 text-sm font-bold leading-none md:text-base">{correct}</span>
      </span>
      <span
        className={cn(
          chip,
          'border-rose-400/55 bg-gradient-to-b from-rose-800/75 to-rose-950/95 text-rose-50',
          'shadow-[0_0_22px_-6px_rgba(251,113,133,0.5)]'
        )}
        aria-label={t.wrong(wrong)}
      >
        <span className="text-[9px] font-medium uppercase leading-none text-rose-200/70 md:text-[10px]">
          {lang === 'zh' ? '错误' : 'Wrong'}
        </span>
        <span className="mt-0.5 text-sm font-bold leading-none md:text-base">{wrong}</span>
      </span>
      {lastVerdict && (
        <motion.span
          key={lastVerdict}
          initial={{ scale: 0.86, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={cn(
            'inline-flex h-11 items-center rounded-xl border px-3 text-xs font-bold md:h-12 md:text-sm',
            lastVerdict === '正确'
              ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-100 shadow-[0_0_18px_-4px_rgba(52,211,153,0.55)]'
              : 'border-rose-400/60 bg-rose-500/25 text-rose-100 shadow-[0_0_18px_-4px_rgba(251,113,133,0.55)]'
          )}
        >
          {t.lastVerdict(lastVerdict)}
        </motion.span>
      )}
    </motion.div>
  );
}
