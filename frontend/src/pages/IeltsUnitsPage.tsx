import {
  faArrowLeft,
  faCheck,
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
import { UnitCardGrid } from '../components/UnitCardGrid';
import { UnitsGridLoading } from '../components/UnitsGridLoading';
import { UserMenu } from '../components/UserMenu';
import { WordTotalBadge } from '../components/WordTotalBadge';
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
import { APP_HEADER_INSET } from '../lib/appChrome';
import { cn } from '../lib/cn';
import {
  unitCardAccentClass,
  unitCardShellClass,
  unitCardTitleClass,
} from '../lib/unitCardChrome';

/** 略增高以容纳更大标题字号 */
const CARD_MIN_H = 'min-h-[104px] sm:min-h-[118px] md:min-h-[128px] lg:min-h-[136px]';

type TransitionPhase = 'idle' | 'disappearing' | 'moving' | 'whiteout';

const TRANSLATIONS = {
  zh: {
    title: '雅思核心词库',
    locked: '锁定',
    words: '词',
    collected: '收录',
    completed: '完成',
    fullCompleted: '全通',
    unitNo: (n: number) => `第${n}单元`,
    cardUnitNo: (n: number) => `单元 ${String(n).padStart(2, '0')}`,
    back: '返回首页',
    lang: 'EN',
  },
  en: {
    title: 'IELTS Core',
    locked: 'LOCKED',
    words: 'words',
    collected: 'Collected',
    completed: 'Done',
    fullCompleted: 'Full',
    unitNo: (n: number) => `Unit ${n}`,
    cardUnitNo: (n: number) => `Unit ${String(n).padStart(2, '0')}`,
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
          getAvailableRootUnits(token, 'ielts', lang),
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
  }, [getAccessToken, lang]);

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
  const totalWords = units.reduce((sum, unit) => sum + (unit.wordCount ?? 0), 0);

  return (
    <div className="relative flex h-screen min-h-0 flex-col bg-zinc-950 text-zinc-100">
      <AmbientBackdrop />

      <header className={cn('relative z-20 flex w-full shrink-0 items-center gap-3 border-b border-white/[0.08] bg-zinc-950/20 py-1.5 backdrop-blur-md md:py-2', APP_HEADER_INSET)}>
        <SiteBrand title={t.title} logoClassName="h-12 w-12 md:h-14 md:w-14" />
        {!unitsLoading ? (
          <WordTotalBadge
            total={totalWords}
            collectedLabel={t.collected}
            wordsLabel={t.words}
            locale={lang === 'zh' ? 'zh-CN' : 'en-US'}
          />
        ) : null}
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
                      cardUnitNo={t.cardUnitNo(unit.unitNo)}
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
                cardUnitNo={t.cardUnitNo(selectedUnit.unitNo)}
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

function SelectedCardCenter({
  unit,
  unitNoLabel,
  cardUnitNo,
  isWhiteout,
  reduceMotion,
}: {
  unit: RootUnit;
  unitNoLabel: string;
  cardUnitNo: string;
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
      <span className="absolute left-3 top-2.5 font-display text-xs font-bold tabular-nums tracking-[0.06em] text-cyan-200 drop-shadow-[0_0_10px_rgba(34,211,238,0.85)]">
        {cardUnitNo}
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
  cardUnitNo,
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
  cardUnitNo: string;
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
            'group relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-[14px] border px-3 py-4 text-center',
            CARD_MIN_H,
            unitCardShellClass({ locked: true })
          )}
          aria-label={`${unitNoLabel} ${unit.label}`}
        >
          <span className="pointer-events-none absolute left-2.5 top-2 z-10 font-display text-[11px] font-bold tabular-nums tracking-[0.04em] text-zinc-400 sm:text-xs">
            {cardUnitNo}
          </span>
          <span className="relative z-10 flex h-5 w-5 items-center justify-center">
            <FontAwesomeIcon icon={faLock} className="h-4 w-4 text-zinc-500" />
          </span>
          <span className="relative z-10 font-display text-[15px] font-semibold text-zinc-400 break-words px-1">
            {unit.label}
          </span>
          <span className="relative z-10 flex h-4 items-center justify-center text-[10px] font-medium uppercase tracking-wider text-zinc-500">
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
                y: -2,
                transition: { type: 'spring', stiffness: 420, damping: 22 },
              }
        }
        whileTap={isTransitioning ? undefined : { scale: 0.985 }}
        className={cn(
          'group relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-[14px] border px-3 py-4 text-center',
          'outline-none transition-[border-color,box-shadow] duration-200',
          CARD_MIN_H,
          unitCardShellClass({ tier: completionTier }),
          isTransitioning && 'pointer-events-none'
        )}
      >
        <UnitCardGrid tier={completionTier} />
        <span
          className={cn(
            'pointer-events-none absolute left-2.5 top-2 z-10 font-display text-[11px] font-bold tabular-nums tracking-[0.04em] sm:text-xs',
            completed
              ? cn(unitCardAccentClass(completionTier), 'drop-shadow-[0_0_6px_currentColor]')
              : 'text-cyan-300 drop-shadow-[0_0_6px_rgba(34,211,238,0.8)]'
          )}
        >
          {cardUnitNo}
        </span>
        {completed ? (
          <span
            className={cn(
              'absolute right-2 top-2 z-20 flex h-4 w-4 items-center justify-center rounded-full text-[8px] text-white',
              isFull
                ? 'bg-gradient-to-br from-[rgb(255,199,64)] to-[rgb(242,115,31)]'
                : 'bg-[rgb(64,242,166)]'
            )}
            title={completedLabel}
            aria-label={completedLabel}
          >
            <FontAwesomeIcon icon={isFull ? faTrophy : faCheck} />
          </span>
        ) : null}

        <span className="relative z-10 flex h-5 w-5 items-center justify-center">
          <FontAwesomeIcon
            icon={ieltsUnitIcon(unit.unitNo)}
            className={cn(
              'h-4 w-4 transition-colors duration-200',
              completed
                ? unitCardAccentClass(completionTier)
                : 'text-zinc-400 group-hover:text-zinc-200'
            )}
          />
        </span>

        <span
          className={cn(
            'relative z-10 px-1 text-center font-display text-[15px] font-semibold leading-snug break-words transition-colors duration-200',
            unitCardTitleClass(completionTier)
          )}
        >
          {unit.label}
        </span>

        <span
          className={cn(
            'relative z-10 flex h-[18px] items-center justify-center gap-1.5 text-[10px] font-medium uppercase tracking-wider',
            completed
              ? unitCardAccentClass(completionTier)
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
                    'inline-flex min-w-[1.5rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[13px] font-bold leading-none tabular-nums tracking-tight normal-case text-black/90',
                    isFull
                      ? 'bg-[rgb(250,199,64)] shadow-[0_1px_4px_rgba(250,199,64,0.45)]'
                      : 'bg-[rgb(64,242,166)] shadow-[0_1px_4px_rgba(64,242,166,0.45)]'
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
              'pointer-events-none absolute bottom-2 right-2.5 z-10 text-[10px] font-medium',
              completed
                ? cn(unitCardAccentClass(completionTier), 'opacity-75')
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
