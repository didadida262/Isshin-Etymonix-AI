import {
  faArrowLeft,
  faCircleCheck,
  faGlobe,
  faLock,
  faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import React, { useCallback, useEffect, useState } from 'react';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { SettingsButton } from '../components/SettingsButton';
import { SiteBrand } from '../components/SiteBrand';
import { UnitsGridLoading } from '../components/UnitsGridLoading';
import { UserMenu } from '../components/UserMenu';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import { useSettingsModal } from '../context/SettingsModalContext';
import { ieltsUnitIcon } from '../data/ieltsUnitIcons';
import { getAvailableRootUnits } from '../data/rootUnits';
import {
  fetchTodayCompletedUnits,
  parsePerfectCountMap,
  unitCompletionTier,
  type UnitCompletionTier,
} from '../lib/studyApi';
import type { RootUnit } from '../types/rootUnit';
import { cn } from '../lib/cn';

/** 略增高以容纳更大标题字号 */
const CARD_MIN_H = 'min-h-[104px] sm:min-h-[118px] md:min-h-[128px] lg:min-h-[136px]';

type TransitionPhase = 'idle' | 'disappearing' | 'moving' | 'whiteout';

const TRANSLATIONS = {
  zh: {
    title: '雅思核心词库',
    locked: '锁定',
    words: '词',
    completed: 'DONE',
    fullCompleted: '全通',
    unitNo: (n: number) => `第${n}单元`,
    back: '返回首页',
    lang: 'EN',
  },
  en: {
    title: 'IELTS Core',
    locked: 'LOCKED',
    words: 'words',
    completed: 'Done',
    fullCompleted: 'Full',
    unitNo: (n: number) => `Unit ${n}`,
    back: 'Back home',
    lang: '中',
  },
} as const;

interface IeltsUnitsPageProps {
  onBack: () => void;
  onOpenUnit: (unitNo: number) => void;
}

export function IeltsUnitsPage({ onBack, onOpenUnit }: IeltsUnitsPageProps) {
  const { lang, toggleLang } = useAppLanguage();
  const { openSettings } = useSettingsModal();
  const { getAccessToken } = useAuth();
  const t = TRANSLATIONS[lang];
  const reduceMotion = useReducedMotion();

  const [units, setUnits] = useState<RootUnit[]>([]);
  const [unitsLoading, setUnitsLoading] = useState(true);
  const [sprintIds, setSprintIds] = useState<Set<number>>(() => new Set());
  const [fullIds, setFullIds] = useState<Set<number>>(() => new Set());
  const [perfectCounts, setPerfectCounts] = useState<Map<number, number>>(
    () => new Map()
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionPhase, setTransitionPhase] =
    useState<TransitionPhase>('idle');

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setUnitsLoading(true);
      try {
        const token = await getAccessToken();
        if (!token || !mounted) {
          if (mounted) setUnits([]);
          return;
        }
        const [list, completed] = await Promise.all([
          getAvailableRootUnits(token, 'ielts'),
          fetchTodayCompletedUnits(token),
        ]);
        if (!mounted) return;
        setUnits(list);
        if (completed) {
          const sprint = completed.sprint_unit_ids ?? [];
          const full = completed.full_unit_ids ?? [];
          // 旧后端无拆分字段时，并集记为冲刺高亮
          if (sprint.length === 0 && full.length === 0 && completed.unit_ids.length) {
            setSprintIds(new Set(completed.unit_ids));
            setFullIds(new Set());
          } else {
            setSprintIds(new Set(sprint));
            setFullIds(new Set(full));
          }
          setPerfectCounts(parsePerfectCountMap(completed.unit_perfect_counts));
        } else {
          setPerfectCounts(new Map());
        }
      } finally {
        if (mounted) setUnitsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [getAccessToken]);

  const openUnit = useCallback(
    (unit: RootUnit) => {
      if (unit.locked || isTransitioning) return;
      setSelectedId(unit.id);
      setIsTransitioning(true);
      setTransitionPhase('disappearing');

      window.setTimeout(() => {
        setTransitionPhase('moving');
      }, 800);

      window.setTimeout(() => {
        setTransitionPhase('whiteout');
      }, 1800);

      window.setTimeout(() => {
        onOpenUnit(unit.unitNo);
      }, 3000);
    },
    [isTransitioning, onOpenUnit]
  );

  const selectedUnit =
    selectedId === null
      ? undefined
      : units.find((u) => u.id === selectedId);

  return (
    <div className="relative flex h-screen min-h-0 flex-col bg-zinc-950 text-zinc-100">
      <AmbientBackdrop />

      <header className="relative z-20 flex w-full shrink-0 items-center border-b border-white/[0.08] bg-zinc-950/20 px-4 py-1.5 backdrop-blur-md md:px-6 md:py-2">
        <SiteBrand title={t.title} logoClassName="h-12 w-12 md:h-14 md:w-14" />
      </header>

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1">
        <aside
          className="relative z-30 flex w-14 shrink-0 flex-col items-center border-r border-white/[0.08] bg-zinc-950/40 py-4 backdrop-blur-md md:w-16"
          aria-label="toolbar"
        >
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300"
            title={t.back}
            aria-label={t.back}
          >
            <FontAwesomeIcon icon={faArrowLeft} className="h-4 w-4" />
          </button>
          <div className="mt-auto flex flex-col items-center gap-3 pb-2 md:pb-4">
            <UserMenu menuPlacement="right-end" />
            <SettingsButton onClick={openSettings} />
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300"
            >
              <FontAwesomeIcon icon={faGlobe} className="h-4 w-4 text-cyan-400" />
            </button>
          </div>
        </aside>

        <main className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-4 sm:py-5 md:px-6">
            {unitsLoading ? (
              <UnitsGridLoading />
            ) : (
              <ul
                className={cn(
                  'mx-auto grid max-w-6xl grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4',
                  transitionPhase === 'whiteout' && 'pointer-events-none'
                )}
              >
                {units.map((unit, index) => {
                  const tier = unitCompletionTier(unit.id, sprintIds, fullIds);
                  const perfectCount = perfectCounts.get(unit.id) ?? 0;
                  return (
                    <UnitCard
                      key={unit.id}
                      unit={unit}
                      index={index}
                      lockedLabel={t.locked}
                      wordsLabel={t.words}
                      unitNoLabel={t.unitNo(unit.unitNo)}
                      completedLabel={
                        tier === 'full' ? t.fullCompleted : t.completed
                      }
                      completionTier={tier}
                      perfectCount={perfectCount}
                      reduceMotion={!!reduceMotion}
                      isTransitioning={isTransitioning}
                      transitionPhase={transitionPhase}
                      onOpen={() => openUnit(unit)}
                    />
                  );
                })}
              </ul>
            )}
          </div>
        </main>
      </div>

      <AnimatePresence>
        {(transitionPhase === 'moving' || transitionPhase === 'whiteout') &&
          selectedUnit && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="absolute inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm"
            >
              <SelectedCardCenter
                unit={selectedUnit}
                unitNoLabel={t.unitNo(selectedUnit.unitNo)}
                isWhiteout={transitionPhase === 'whiteout'}
                reduceMotion={!!reduceMotion}
              />
            </motion.div>
          )}
      </AnimatePresence>

      <AnimatePresence>
        {transitionPhase === 'whiteout' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.2 }}
            className="absolute inset-0 z-[60] bg-white"
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function formatUnitNo(unitNo: number): string {
  return String(unitNo).padStart(2, '0');
}

function SelectedCardCenter({
  unit,
  unitNoLabel,
  isWhiteout,
  reduceMotion,
}: {
  unit: RootUnit;
  unitNoLabel: string;
  isWhiteout: boolean;
  reduceMotion: boolean;
}) {
  return (
    <motion.div
      initial={reduceMotion ? false : { scale: 0.8, opacity: 0 }}
      animate={{ scale: 1.2, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20, duration: 1 }}
      className="relative flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-2xl border border-cyan-400/60 bg-gradient-to-br from-violet-900/60 via-zinc-900/90 to-cyan-900/60 px-4 shadow-[0_0_60px_-10px_rgba(34,211,238,0.5),0_0_100px_-20px_rgba(139,92,246,0.4)]"
    >
      <span className="absolute left-3 top-2.5 font-display text-sm font-bold tabular-nums tracking-[0.14em] text-cyan-200 drop-shadow-[0_0_10px_rgba(34,211,238,0.85)]">
        {formatUnitNo(unit.unitNo)}
      </span>
      <FontAwesomeIcon
        icon={ieltsUnitIcon(unit.unitNo)}
        className="h-8 w-8 text-cyan-300"
      />
      <span className="sr-only">{unitNoLabel}</span>
      <motion.span
        className="text-center text-lg font-bold leading-snug text-white md:text-xl"
        animate={
          !isWhiteout
            ? {
                textShadow: [
                  '0 0 20px rgba(34,211,238,0.5)',
                  '0 0 40px rgba(139,92,246,0.6)',
                  '0 0 20px rgba(34,211,238,0.5)',
                ],
              }
            : { textShadow: '0 0 100px rgba(255,255,255,1)' }
        }
        transition={{ duration: 1.5, repeat: Infinity }}
      >
        {unit.label}
      </motion.span>
    </motion.div>
  );
}

const UnitCard = React.memo(function UnitCard({
  unit,
  index,
  lockedLabel,
  wordsLabel,
  unitNoLabel,
  completedLabel,
  completionTier,
  perfectCount,
  reduceMotion,
  isTransitioning,
  transitionPhase,
  onOpen,
}: {
  unit: RootUnit;
  index: number;
  lockedLabel: string;
  wordsLabel: string;
  unitNoLabel: string;
  completedLabel: string;
  completionTier: UnitCompletionTier;
  perfectCount: number;
  reduceMotion: boolean;
  isTransitioning: boolean;
  transitionPhase: TransitionPhase;
  onOpen: () => void;
}) {
  const locked = unit.locked;
  const completed = completionTier !== 'none';
  const isFull = completionTier === 'full';
  const showCount = completed && perfectCount > 1;

  const gridOpacity = (() => {
    if (!isTransitioning) return 1;
    if (
      transitionPhase === 'disappearing' ||
      transitionPhase === 'moving' ||
      transitionPhase === 'whiteout'
    ) {
      return 0;
    }
    return 1;
  })();

  if (locked) {
    return (
      <motion.li
        className="min-w-0"
        animate={{ opacity: gridOpacity }}
        transition={{ opacity: { duration: 0.8 } }}
      >
        <button
          type="button"
          disabled
          className={cn(
            'group relative flex w-full flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-center md:py-4',
            CARD_MIN_H,
            'cursor-not-allowed border border-zinc-600/45 bg-gradient-to-b from-zinc-800/95 to-zinc-900/98 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
          )}
          aria-label={`${unitNoLabel} ${unit.label}`}
        >
          <span className="pointer-events-none absolute left-2.5 top-2 z-10 font-display text-sm font-bold tabular-nums tracking-[0.14em] text-zinc-400">
            {formatUnitNo(unit.unitNo)}
          </span>
          <span className="flex h-5 w-5 items-center justify-center">
            <FontAwesomeIcon icon={faLock} className="h-5 w-5 text-zinc-500" />
          </span>
          <span className="font-display text-base font-medium text-zinc-400 break-words px-1 md:text-lg">
            {unit.label}
          </span>
          <span className="flex h-4 items-center justify-center text-xs font-medium uppercase tracking-wider text-zinc-500">
            {lockedLabel}
          </span>
        </button>
      </motion.li>
    );
  }

  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.92 }}
      animate={{ opacity: gridOpacity, y: 0, scale: 1 }}
      transition={{
        type: 'spring',
        stiffness: 520,
        damping: 20,
        mass: 0.52,
        delay: reduceMotion || isTransitioning ? 0 : index * 0.012,
        opacity: { duration: isTransitioning ? 0.8 : 0.35 },
      }}
      className="min-w-0"
    >
      <motion.button
        type="button"
        onClick={onOpen}
        disabled={isTransitioning}
        aria-label={`${unitNoLabel} ${unit.label}`}
        whileHover={
          isTransitioning
            ? undefined
            : {
                y: -4,
                scale: 1.04,
                transition: { type: 'spring', stiffness: 420, damping: 22 },
              }
        }
        whileTap={isTransitioning ? undefined : { scale: 0.97 }}
        className={cn(
          'group relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border px-3 py-4 text-center md:py-4',
          'outline-none transition-all duration-500',
          CARD_MIN_H,
          isFull
            ? 'border-amber-400/70 bg-amber-950/25 shadow-[0_0_36px_-6px_rgba(251,191,36,0.55),0_0_18px_-6px_rgba(245,158,11,0.4),inset_0_1px_0_rgba(255,255,255,0.16)] hover:border-amber-300/80'
            : completed
              ? 'border-emerald-400/55 bg-emerald-950/20 shadow-[0_0_28px_-8px_rgba(52,211,153,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-emerald-300/70'
              : 'border-white/20 bg-white/[0.02] hover:border-cyan-400/40 hover:bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
          isTransitioning && 'pointer-events-none'
        )}
      >
        <span
          className={cn(
            'pointer-events-none absolute left-2.5 top-2 z-10 font-display text-sm font-bold tabular-nums tracking-[0.14em] md:text-[15px]',
            isFull
              ? 'text-amber-200 drop-shadow-[0_0_10px_rgba(251,191,36,0.9)]'
              : completed
                ? 'text-emerald-300 drop-shadow-[0_0_10px_rgba(52,211,153,0.85)]'
                : 'text-cyan-200 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)] group-hover:text-cyan-100'
          )}
        >
          {formatUnitNo(unit.unitNo)}
        </span>
        {completed ? (
          <span
            className={cn(
              'absolute right-2 top-2 z-20 flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-white shadow-lg',
              isFull
                ? 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-amber-500/45'
                : 'bg-emerald-500 shadow-emerald-500/35'
            )}
            title={completedLabel}
            aria-label={completedLabel}
          >
            <FontAwesomeIcon icon={isFull ? faTrophy : faCircleCheck} />
          </span>
        ) : null}

        <div
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-xl"
          aria-hidden
        >
          <div
            className={cn(
              'absolute inset-0 bg-gradient-to-br opacity-80 transition-all duration-700 group-hover:opacity-100',
              isFull
                ? 'from-amber-500/30 via-zinc-900/80 to-orange-600/25'
                : completed
                  ? 'from-emerald-600/25 via-zinc-900/80 to-cyan-600/20'
                  : 'from-violet-600/15 via-zinc-900/80 to-cyan-600/15'
            )}
          />
          <div className="absolute inset-0 rounded-xl bg-[linear-gradient(155deg,rgba(255,255,255,0.06)_0%,transparent_40%,transparent_60%,rgba(139,92,246,0.06)_100%)] opacity-80" />
          <div
            className={cn(
              'absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl opacity-60 transition-opacity duration-500 group-hover:opacity-100',
              isFull
                ? 'bg-amber-400/40'
                : completed
                  ? 'bg-emerald-400/30'
                  : 'bg-cyan-500/22'
            )}
          />
          <div
            className={cn(
              'absolute -bottom-10 -left-8 h-32 w-32 rounded-full blur-2xl opacity-60 transition-opacity duration-500 group-hover:opacity-100',
              isFull ? 'bg-orange-500/30' : 'bg-violet-600/28'
            )}
          />
          <div
            className={cn(
              'absolute inset-0',
              isFull
                ? 'bg-[radial-gradient(ellipse_85%_70%_at_35%_15%,rgba(251,191,36,0.34),transparent_58%)]'
                : completed
                  ? 'bg-[radial-gradient(ellipse_85%_70%_at_35%_15%,rgba(52,211,153,0.28),transparent_58%)]'
                  : 'bg-[radial-gradient(ellipse_85%_70%_at_35%_15%,rgba(139,92,246,0.28),transparent_58%)]'
            )}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_75%_85%,rgba(34,211,238,0.18),transparent_52%)]" />
          <div
            className="absolute inset-0 opacity-[0.35] mix-blend-overlay"
            style={{
              backgroundImage: `linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)`,
              backgroundSize: '10px 10px',
            }}
          />
          <div
            className={cn(
              'absolute inset-x-3 bottom-0 h-px bg-gradient-to-r from-transparent to-transparent',
              isFull
                ? 'via-amber-300/70 group-hover:via-amber-200/80'
                : completed
                  ? 'via-emerald-400/55 group-hover:via-emerald-300/65'
                  : 'via-violet-400/40 group-hover:via-cyan-400/45'
            )}
          />
          <div className="absolute inset-0 opacity-0 bg-[length:200%_100%] bg-[linear-gradient(105deg,transparent_40%,rgba(255,255,255,0.18)_50%,transparent_60%)] group-hover:animate-sheen-sweep-once" />
        </div>

        <motion.span
          className="relative z-10 flex h-5 w-5 items-center justify-center will-change-transform"
          whileHover={{ rotate: [0, -8, 8, 0], scale: 1.08 }}
          transition={{ type: 'spring', stiffness: 400, damping: 18 }}
        >
          <FontAwesomeIcon
            icon={ieltsUnitIcon(unit.unitNo)}
            className={cn(
              'h-5 w-5 transition-colors duration-300',
              isFull
                ? 'text-amber-300'
                : completed
                  ? 'text-emerald-300'
                  : 'text-zinc-300 group-hover:text-cyan-200'
            )}
          />
        </motion.span>

        <span
          className={cn(
            'relative z-10 font-display text-base font-semibold transition-colors duration-300 md:text-lg',
            isFull
              ? 'text-amber-50 group-hover:text-white'
              : completed
                ? 'text-emerald-50 group-hover:text-white'
                : 'text-zinc-200 group-hover:text-white'
          )}
        >
          {unit.label}
        </span>

        <span
          className={cn(
            'relative z-10 flex h-5 items-center justify-center gap-1.5 text-xs font-medium uppercase tracking-wider',
            isFull
              ? 'text-amber-300/95'
              : completed
                ? 'text-emerald-400/90'
                : 'pointer-events-none text-transparent select-none'
          )}
          aria-hidden={!completed}
        >
          {completed ? (
            <>
              <span>{completedLabel}</span>
              {showCount ? (
                <span
                  className={cn(
                    'inline-flex min-w-[1.5rem] items-center justify-center rounded-md px-1.5 py-0.5 text-[13px] font-bold leading-none tabular-nums tracking-tight normal-case shadow-sm',
                    isFull
                      ? 'bg-amber-400 text-amber-950 shadow-amber-400/40'
                      : 'bg-emerald-400 text-emerald-950 shadow-emerald-400/40'
                  )}
                  title={`${perfectCount}`}
                >
                  ×{perfectCount}
                </span>
              ) : null}
            </>
          ) : (
            lockedLabel
          )}
        </span>

        {typeof unit.wordCount === 'number' ? (
          <span
            className={cn(
              'pointer-events-none absolute bottom-2 right-2.5 z-10 text-xs uppercase tracking-wider',
              isFull
                ? 'text-amber-400/85'
                : completed
                  ? 'text-emerald-500/80'
                  : 'text-zinc-500'
            )}
          >
            {unit.wordCount} {wordsLabel}
          </span>
        ) : null}
      </motion.button>
    </motion.li>
  );
});
