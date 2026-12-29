import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAppLanguage } from '../context/AppLanguageContext';
import { cn } from '../lib/cn';

const COPY = {
  zh: {
    title: '同步词库',
    hint: '正在拉取单元与解锁状态…',
  },
  en: {
    title: 'Syncing arsenal',
    hint: 'Fetching units and unlock state…',
  },
} as const;

export function UnitsGridLoading({
  className,
  title,
  hint,
  density = 'page',
}: {
  className?: string;
  title?: string;
  hint?: string;
  density?: 'page' | 'panel';
}) {
  const { lang } = useAppLanguage();
  const t = COPY[lang];
  const reduceMotion = useReducedMotion();
  const heading = title ?? t.title;
  const subtitle = hint ?? t.hint;

  // 祖先 AnimatePresence initial={false} 会把首屏循环动效整棵子树禁掉
  return (
    <AnimatePresence initial>
      <div
        className={cn(
          'relative flex h-full flex-col items-center justify-center',
          density === 'panel' ? 'min-h-[12rem] gap-4' : 'min-h-[16rem] gap-6',
          className
        )}
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div
          className={cn(
            'relative flex items-center justify-center',
            density === 'panel' ? 'h-20 w-20' : 'h-28 w-28 md:h-32 md:w-32'
          )}
        >
          {/* 外环 */}
          <motion.div
            className="absolute inset-0 rounded-full border border-cyan-400/25"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0%, rgba(34,211,238,0.55) 18%, transparent 36%, rgba(139,92,246,0.45) 58%, transparent 72%, rgba(34,211,238,0.35) 88%, transparent 100%)',
              mask: 'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))',
              WebkitMask:
                'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))',
            }}
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={
              reduceMotion
                ? undefined
                : { duration: 2.8, repeat: Infinity, ease: 'linear' }
            }
          />
          {/* 中环反向 */}
          <motion.div
            className={cn(
              'absolute rounded-full border border-violet-400/20',
              density === 'panel' ? 'inset-2' : 'inset-3'
            )}
            style={{
              background:
                'conic-gradient(from 180deg, transparent 0%, rgba(167,139,250,0.5) 22%, transparent 40%, rgba(34,211,238,0.4) 65%, transparent 100%)',
              mask: 'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))',
              WebkitMask:
                'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))',
            }}
            animate={reduceMotion ? undefined : { rotate: -360 }}
            transition={
              reduceMotion
                ? undefined
                : { duration: 3.6, repeat: Infinity, ease: 'linear' }
            }
          />
          {/* 内核光晕 */}
          <motion.div
            className={cn(
              'absolute rounded-full bg-gradient-to-br from-cyan-400/25 via-violet-500/20 to-fuchsia-500/15 shadow-[0_0_40px_-8px_rgba(34,211,238,0.55)]',
              density === 'panel' ? 'inset-5' : 'inset-8'
            )}
            animate={
              reduceMotion
                ? undefined
                : { scale: [0.92, 1.06, 0.92], opacity: [0.65, 1, 0.65] }
            }
            transition={
              reduceMotion
                ? undefined
                : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
            }
          />
          {/* 中心菱形 */}
          <motion.div
            className="relative z-10 h-3.5 w-3.5 rounded-[3px] border border-cyan-300/70 bg-cyan-400/40 shadow-[0_0_16px_rgba(34,211,238,0.7)]"
            animate={reduceMotion ? { rotate: 45 } : { rotate: [45, 225, 45] }}
            transition={
              reduceMotion
                ? undefined
                : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
            }
          />
          {/* 轨道点 */}
          {!reduceMotion &&
            [0, 1].map((i) => (
              <motion.div
                key={i}
                className="pointer-events-none absolute inset-0"
                animate={{ rotate: 360 }}
                transition={{
                  duration: 2.4 + i * 0.8,
                  repeat: Infinity,
                  ease: 'linear',
                }}
              >
                <span
                  className={cn(
                    'absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 rounded-full shadow-[0_0_8px_rgba(34,211,238,0.9)]',
                    i === 0 ? 'bg-cyan-300' : 'top-auto bottom-1 bg-violet-300'
                  )}
                />
              </motion.div>
            ))}
        </div>

        <div className="text-center">
          <p className="font-display text-sm font-semibold tracking-wide text-cyan-100/90 md:text-base">
            {heading}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500 md:text-sm">{subtitle}</p>
          <div className="mx-auto mt-4 flex h-0.5 w-36 overflow-hidden rounded-full bg-white/5 md:w-44">
            <motion.div
              className="h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-cyan-400 to-violet-400"
              animate={reduceMotion ? undefined : { x: ['-100%', '300%'] }}
              transition={
                reduceMotion
                  ? undefined
                  : { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
              }
            />
          </div>
        </div>
        <span className="sr-only">{subtitle}</span>
      </div>
    </AnimatePresence>
  );
}
