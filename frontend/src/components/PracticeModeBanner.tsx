import { faBolt, faLayerGroup, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { motion } from 'framer-motion';
import type { PracticeMode } from '../context/GameSessionContext';
import { cn } from '../lib/cn';

export function PracticeModeBanner({
  mode,
  kicker,
  title,
  detail,
  reduceMotion,
}: {
  mode: PracticeMode;
  kicker: string;
  title: string;
  detail: string;
  reduceMotion: boolean;
}) {
  const isFull = mode === 'full';
  const isWrong = mode === 'wrong';
  const accent = isWrong ? 'wrong' : isFull ? 'full' : 'strike';

  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-black/50 px-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.12 : 0.2 }}
      role="status"
      aria-live="polite"
    >
      <motion.div
        initial={
          reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }
        }
        animate={{ opacity: 1, scale: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.04 }}
        transition={{ type: 'spring', stiffness: 380, damping: 26 }}
        className={cn(
          'relative w-full max-w-[312px] overflow-hidden rounded-[24px] px-7 pb-6 pt-6 text-center',
          accent === 'full'
            ? 'shadow-[0_8px_28px_rgba(139,92,246,0.42),0_14px_24px_rgba(0,0,0,0.55)]'
            : accent === 'wrong'
              ? 'shadow-[0_8px_28px_rgba(251,113,133,0.42),0_14px_24px_rgba(0,0,0,0.55)]'
              : 'shadow-[0_8px_28px_rgba(34,211,238,0.42),0_14px_24px_rgba(0,0,0,0.55)]'
        )}
        style={{
          background:
            'linear-gradient(180deg, rgba(20,20,31,0.96) 0%, rgba(10,13,23,0.98) 100%)',
        }}
      >
        <div
          className={cn(
            'pointer-events-none absolute inset-0',
            accent === 'full'
              ? 'bg-[radial-gradient(ellipse_80%_55%_at_50%_0%,rgba(139,92,246,0.22),transparent_70%)]'
              : accent === 'wrong'
                ? 'bg-[radial-gradient(ellipse_80%_55%_at_50%_0%,rgba(251,113,133,0.22),transparent_70%)]'
                : 'bg-[radial-gradient(ellipse_80%_55%_at_50%_0%,rgba(34,211,238,0.22),transparent_70%)]'
          )}
          aria-hidden
        />
        <div
          className={cn(
            'pointer-events-none absolute inset-0 rounded-[24px] border',
            accent === 'full'
              ? 'border-violet-400/75'
              : accent === 'wrong'
                ? 'border-rose-400/75'
                : 'border-cyan-400/75'
          )}
          aria-hidden
        />
        {!reduceMotion ? (
          <motion.div
            className="pointer-events-none absolute inset-y-0 w-24 rotate-[18deg] bg-gradient-to-r from-transparent via-white/20 to-transparent"
            initial={{ x: -180, opacity: 1 }}
            animate={{ x: 280, opacity: 0 }}
            transition={{ duration: 0.72, delay: 0.06, ease: 'easeInOut' }}
            aria-hidden
          />
        ) : null}

        <div className="relative z-10 flex flex-col items-center gap-3.5">
          <div className="relative flex h-[92px] w-[92px] items-center justify-center">
            {!reduceMotion ? (
              <motion.span
                className={cn(
                  'absolute h-[86px] w-[86px] rounded-full border',
                  accent === 'full'
                    ? 'border-violet-400/30'
                    : accent === 'wrong'
                      ? 'border-rose-400/30'
                      : 'border-cyan-400/30'
                )}
                initial={{ scale: 0.88, opacity: 0.85 }}
                animate={{ scale: 1.22, opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
              />
            ) : null}
            <span
              className={cn(
                'flex h-[68px] w-[68px] items-center justify-center rounded-full border',
                accent === 'full'
                  ? 'border-violet-300/55 bg-[radial-gradient(circle,rgba(139,92,246,0.34),rgba(139,92,246,0.06))] text-violet-200 shadow-[0_0_18px_rgba(139,92,246,0.55)]'
                  : accent === 'wrong'
                    ? 'border-rose-300/55 bg-[radial-gradient(circle,rgba(251,113,133,0.34),rgba(251,113,133,0.06))] text-rose-200 shadow-[0_0_18px_rgba(251,113,133,0.55)]'
                    : 'border-cyan-300/55 bg-[radial-gradient(circle,rgba(34,211,238,0.34),rgba(34,211,238,0.06))] text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.55)]'
              )}
            >
              <FontAwesomeIcon
                icon={accent === 'full' ? faLayerGroup : accent === 'wrong' ? faRotateLeft : faBolt}
                className="h-7 w-7"
              />
            </span>
          </div>

          <p
            className={cn(
              'text-[11px] font-bold tracking-[0.26em]',
              accent === 'full'
                ? 'text-violet-200/90'
                : accent === 'wrong'
                  ? 'text-rose-200/90'
                  : 'text-cyan-200/90'
            )}
          >
            {kicker}
          </p>
          <p
            className={cn(
              'font-display text-[28px] font-extrabold leading-none text-white',
              accent === 'full'
                ? 'drop-shadow-[0_0_12px_rgba(139,92,246,0.55)]'
                : accent === 'wrong'
                  ? 'drop-shadow-[0_0_12px_rgba(251,113,133,0.55)]'
                  : 'drop-shadow-[0_0_12px_rgba(34,211,238,0.55)]'
            )}
          >
            {title}
          </p>
          <p className="text-sm font-medium text-zinc-400">{detail}</p>
        </div>
      </motion.div>
    </motion.div>
  );
}
