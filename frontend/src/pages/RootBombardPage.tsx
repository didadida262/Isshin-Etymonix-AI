import { faArrowLeft, faCircleCheck, faGlobe, faLock, faTrophy, faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useLayoutEffect, useRef, useState, useEffect } from 'react';
import React from 'react';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { SettingsButton } from '../components/SettingsButton';
import { SiteBrand } from '../components/SiteBrand';
import { UnitsGridLoading } from '../components/UnitsGridLoading';
import { UserMenu } from '../components/UserMenu';
import { useSettingsModal } from '../context/SettingsModalContext';
import { useAuth } from '../context/AuthContext';
import { getAvailableRootUnits } from '../data/rootUnits';
import type { RootUnit } from '../types/rootUnit';
import { useAppLanguage } from '../context/AppLanguageContext';
import { cn } from '../lib/cn';
import { preloadBrainLogo } from '../lib/preloadBrainLogo';
import {
  fetchTodayCompletedUnits,
  parsePerfectCountMap,
  unitCompletionTier,
  type UnitCompletionTier,
} from '../lib/studyApi';

const GRID_COLS = 4;

/** 未测量前用估算值，避免首帧错位过大 */
const FALLBACK_CELL = { w: 156, h: 134 };

function spreadOffset(
  index: number,
  cell: { w: number; h: number },
  gridCols: number,
  gridRows: number
): { x: number; y: number } {
  const col = index % gridCols;
  const row = Math.floor(index / gridCols);
  const cx = (gridCols - 1) / 2;
  const cy = (gridRows - 1) / 2;
  return {
    x: (cx - col) * cell.w,
    y: (cy - row) * cell.h,
  };
}

const TRANSLATIONS = {
  zh: {
    title: 'Isshin 英文词根斩',
    locked: '锁定',
    unlocked: '未解锁',
    completed: 'DONE',
    fullCompleted: '全通',
    toast: 'Unit 1 轰炸流程即将接入，当前为占位反馈。',
    lang: 'EN',
  },
  en: {
    title: 'Isshin English Root Kill',
    locked: 'LOCKED',
    unlocked: 'Not Unlocked',
    completed: 'Done',
    fullCompleted: 'Full',
    toast: 'Unit 1 bombarding process is coming soon.',
    lang: '中',
  },
} as const;

interface RootBombardPageProps {
  onStartBombard: (unitId: number) => void;
  onBack?: () => void;
}

export function RootBombardPage({ onStartBombard, onBack }: RootBombardPageProps) {
  const { lang, toggleLang } = useAppLanguage();
  const { openSettings } = useSettingsModal();
  const { getAccessToken } = useAuth();
  const t = TRANSLATIONS[lang];

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionPhase, setTransitionPhase] = useState<'idle' | 'disappearing' | 'moving' | 'whiteout'>('idle');
  const gridRef = useRef<HTMLUListElement>(null);
  const [cellMetrics, setCellMetrics] = useState<{ w: number; h: number } | null>(
    null,
  );
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    preloadBrainLogo();
  }, []);
  
  // 动态加载可用单元（解锁状态来自后端词库）
  const [availableUnits, setAvailableUnits] = useState<RootUnit[]>([]);
  const [unitsLoading, setUnitsLoading] = useState(true);
  const [sprintIds, setSprintIds] = useState<Set<number>>(() => new Set());
  const [fullIds, setFullIds] = useState<Set<number>>(() => new Set());
  const [perfectCounts, setPerfectCounts] = useState<Map<number, number>>(
    () => new Map()
  );

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setUnitsLoading(true);
      try {
        const token = await getAccessToken();
        if (!token || !mounted) {
          if (mounted) {
            setAvailableUnits(
              Array.from({ length: 30 }, (_, i) => ({
                id: i + 1,
                unitNo: i + 1,
                label: `Unit ${i + 1}`,
                locked: true,
              }))
            );
            setSprintIds(new Set());
            setFullIds(new Set());
            setPerfectCounts(new Map());
          }
          return;
        }
        const [units, completed] = await Promise.all([
          getAvailableRootUnits(token),
          fetchTodayCompletedUnits(token),
        ]);
        if (!mounted) return;
        setAvailableUnits(units);
        if (completed) {
          const sprint = completed.sprint_unit_ids ?? [];
          const full = completed.full_unit_ids ?? [];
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

  const unitCount = availableUnits.length;
  const gridRows = Math.ceil(unitCount / GRID_COLS);

  useLayoutEffect(() => {
    const ul = gridRef.current;
    if (!ul) return;
    const li = ul.querySelector(':scope > li');
    if (!li) return;
    const r = li.getBoundingClientRect();
    const style = getComputedStyle(ul);
    const gap = parseFloat(style.rowGap || style.gap || '12') || 12;
    setCellMetrics({ w: r.width + gap, h: r.height + gap });
  }, [availableUnits]);

  const handleOpenUnit = useCallback(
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
        onStartBombard(unit.unitNo);
      }, 3000);
    },
    [isTransitioning, onStartBombard]
  );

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
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300"
              title={lang === 'zh' ? '返回首页' : 'Back home'}
              aria-label={lang === 'zh' ? '返回首页' : 'Back home'}
            >
              <FontAwesomeIcon icon={faArrowLeft} className="h-4 w-4" />
            </button>
          ) : null}
          <div className="mt-auto flex flex-col items-center gap-3 pb-2 md:pb-4">
            <UserMenu menuPlacement="right-end" />
            <SettingsButton onClick={openSettings} />
            <button
              type="button"
              onClick={toggleLang}
              title={lang === 'zh' ? 'Switch to English' : '切换到中文'}
              aria-label={
                lang === 'zh'
                  ? `Switch to English (${t.lang})`
                  : `切换到中文 (${t.lang})`
              }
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
                ref={gridRef}
                className={cn(
                  'mx-auto grid max-w-6xl grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4',
                  transitionPhase === 'whiteout' && 'pointer-events-none'
                )}
              >
                {availableUnits.map((unit: RootUnit, index: number) => {
                  const byId = unitCompletionTier(unit.id, sprintIds, fullIds);
                  const byNo = unitCompletionTier(unit.unitNo, sprintIds, fullIds);
                  const tier: UnitCompletionTier =
                    byId === 'full' || byNo === 'full'
                      ? 'full'
                      : byId === 'sprint' || byNo === 'sprint'
                        ? 'sprint'
                        : 'none';
                  const perfectCount =
                    perfectCounts.get(unit.id) ??
                    perfectCounts.get(unit.unitNo) ??
                    0;
                  return (
                    <UnitCard
                      key={unit.id}
                      index={index}
                      cell={cellMetrics ?? FALLBACK_CELL}
                      gridCols={GRID_COLS}
                      gridRows={gridRows}
                      reduceMotion={!!reduceMotion}
                      unit={unit}
                      translations={t}
                      selected={selectedId === unit.id}
                      completionTier={tier}
                      perfectCount={perfectCount}
                      isTransitioning={isTransitioning}
                      transitionPhase={transitionPhase}
                      onSelect={() => handleOpenUnit(unit)}
                    />
                  );
                })}
              </ul>
            )}
          </div>
        </main>
      </div>

      <AnimatePresence>
        {(transitionPhase === 'moving' || transitionPhase === 'whiteout') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm"
          >
            {selectedId !== null && (
              <SelectedCardCenter
                unit={availableUnits.find((u: RootUnit) => u.id === selectedId)!}
                isWhiteout={transitionPhase === 'whiteout'}
                reduceMotion={!!reduceMotion}
              />
            )}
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
  isWhiteout,
  reduceMotion,
}: {
  unit: RootUnit;
  isWhiteout: boolean;
  reduceMotion: boolean;
}) {
  return (
    <motion.div
      initial={reduceMotion ? false : { scale: 0.8, opacity: 0 }}
      animate={{ scale: 1.2, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20, duration: 1 }}
      className="relative flex h-40 w-40 flex-col items-center justify-center rounded-2xl border border-cyan-400/60 bg-gradient-to-br from-violet-900/60 via-zinc-900/90 to-cyan-900/60 shadow-[0_0_60px_-10px_rgba(34,211,238,0.5),0_0_100px_-20px_rgba(139,92,246,0.4)]"
    >
      <motion.span
        className="mb-2 text-2xl font-bold text-white"
        animate={!isWhiteout ? {
          textShadow: [
            '0 0 20px rgba(34,211,238,0.5)',
            '0 0 40px rgba(139,92,246,0.6)',
            '0 0 20px rgba(34,211,238,0.5)',
          ],
        } : { textShadow: '0 0 100px rgba(255,255,255,1)' }}
        transition={{ duration: 1.5, repeat: Infinity }}
      >
        {unit.label}
      </motion.span>
      <FontAwesomeIcon
        icon={faWandMagicSparkles}
        className="h-8 w-8 text-cyan-300"
      />
    </motion.div>
  );
}

/** 与底部「锁定」行同高，保证解锁/锁定卡片等高 */
const CARD_MIN_H = 'min-h-[96px] sm:min-h-[110px] md:min-h-[118px] lg:min-h-[124px]';

interface UnitCardProps {
  index: number;
  cell: { w: number; h: number };
  gridCols: number;
  gridRows: number;
  reduceMotion: boolean;
  unit: RootUnit;
  translations: (typeof TRANSLATIONS)['zh' | 'en'];
  selected: boolean;
  completionTier: UnitCompletionTier;
  perfectCount: number;
  isTransitioning: boolean;
  transitionPhase: 'idle' | 'disappearing' | 'moving' | 'whiteout';
  onSelect: () => void;
}

const UnitCard = React.memo(({
  index,
  cell,
  gridCols,
  gridRows,
  reduceMotion,
  unit,
  translations,
  selected,
  completionTier,
  perfectCount,
  isTransitioning,
  transitionPhase,
  onSelect,
}: UnitCardProps) => {
  const locked = unit.locked;
  const completed = completionTier !== 'none';
  const isFull = completionTier === 'full';
  const doneLabel = isFull ? translations.fullCompleted : translations.completed;
  const showCount = completed && perfectCount > 1;
  const off = spreadOffset(index, cell, gridCols, gridRows);
  const stackTwist = (index % 7) * 0.9 - 2.7;

  const getOpacity = () => {
    if (!isTransitioning) return 1;
    if (transitionPhase === 'disappearing') return 0;
    if (transitionPhase === 'moving' || transitionPhase === 'whiteout') return 0;
    return 1;
  };

  return (
    <motion.li
      initial={
        reduceMotion
          ? false
          : {
              x: off.x,
              y: off.y,
              scale: 0.48,
              rotate: stackTwist,
              opacity: 1,
            }
      }
      animate={{
        x: 0,
        y: 0,
        scale: 1,
        rotate: 0,
        opacity: getOpacity(),
      }}
      transition={{
        type: 'spring',
        stiffness: 520,
        damping: 20,
        mass: 0.52,
        delay: reduceMotion ? 0 : index * 0.004,
        opacity: { duration: 0.8 },
      }}
      style={{ zIndex: index }}
      className="min-w-0"
    >
      {locked ? (
        <button
          type="button"
          disabled
          className={cn(
            'group relative flex w-full flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-center md:py-4',
            CARD_MIN_H,
            'cursor-not-allowed border border-zinc-600/45 bg-gradient-to-b from-zinc-800/95 to-zinc-900/98 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
          )}
        >
          <span className="flex h-5 w-5 items-center justify-center">
            <FontAwesomeIcon
              icon={faLock}
              className="h-5 w-5 text-zinc-500"
              title={translations.unlocked}
            />
          </span>
          <span className="font-display text-sm font-medium text-zinc-400">
            {unit.label}
          </span>
          <span className="flex h-4 items-center justify-center text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            {translations.locked}
          </span>
        </button>
      ) : (
        <motion.button
          type="button"
          onClick={onSelect}
          whileHover={{
            y: -4,
            scale: 1.04,
            transition: { type: 'spring', stiffness: 420, damping: 22 },
          }}
          whileTap={{ scale: 0.97 }}
          animate={
            selected
              ? {
                  scale: 1.02,
                  boxShadow: [
                    '0 0 20px -6px rgba(34,211,238,0.3)',
                    '0 0 32px -4px rgba(139,92,246,0.45)',
                    '0 0 20px -6px rgba(34,211,238,0.3)',
                  ],
                }
              : { scale: 1, boxShadow: '0 0 0 0 transparent' }
          }
          transition={
            selected
              ? {
                  scale: { type: 'spring', stiffness: 300, damping: 20 },
                  boxShadow: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
                }
              : { scale: { type: 'spring', stiffness: 300, damping: 20 } }
          }
          className={cn(
            'group relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border px-3 py-4 text-center md:py-4',
            'outline-none transition-all duration-500',
            CARD_MIN_H,
            selected
              ? 'border-cyan-400/60 shadow-[0_0_25px_-5px_rgba(34,211,238,0.4),inset_0_1px_0_rgba(255,255,255,0.15)] scale-[1.02]'
              : isFull
                ? 'border-amber-400/70 bg-amber-950/25 shadow-[0_0_36px_-6px_rgba(251,191,36,0.55),0_0_18px_-6px_rgba(245,158,11,0.4),inset_0_1px_0_rgba(255,255,255,0.16)] hover:border-amber-300/80'
                : completed
                  ? 'border-emerald-400/55 bg-emerald-950/20 shadow-[0_0_28px_-8px_rgba(52,211,153,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-emerald-300/70'
                  : 'border-white/20 bg-white/[0.02] hover:border-cyan-400/40 hover:bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]',
          )}
        >
          <AnimatePresence>
            {(selected || completed) && (
              <motion.div
                initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.5, rotate: -45 }}
                className={cn(
                  'absolute right-2 top-2 z-20 flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-white shadow-lg',
                  selected
                    ? 'bg-cyan-500 shadow-cyan-500/30'
                    : isFull
                      ? 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-amber-500/45'
                      : 'bg-emerald-500 shadow-emerald-500/35'
                )}
                title={selected ? undefined : doneLabel}
                aria-label={selected ? undefined : doneLabel}
              >
                <FontAwesomeIcon icon={selected ? faCircleCheck : isFull ? faTrophy : faCircleCheck} />
              </motion.div>
            )}
          </AnimatePresence>
          <div
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-xl"
            aria-hidden
          >
            {/* 主色渐变底 */}
            <div
              className={cn(
                'absolute inset-0 bg-gradient-to-br transition-all duration-700',
                selected
                  ? 'from-violet-800/40 via-zinc-900/90 to-cyan-900/40 opacity-100'
                  : isFull
                    ? 'from-amber-500/30 via-zinc-900/80 to-orange-600/25 opacity-80 group-hover:opacity-100'
                    : completed
                      ? 'from-emerald-600/25 via-zinc-900/80 to-cyan-600/20 opacity-80 group-hover:opacity-100'
                      : 'from-violet-600/15 via-zinc-900/80 to-cyan-600/15 opacity-80 group-hover:opacity-100',
              )}
            />
            {/* 斜向高光层 */}
            <div
              className={cn(
                'absolute inset-0 rounded-xl opacity-80',
                selected
                  ? 'bg-[linear-gradient(155deg,rgba(255,255,255,0.09)_0%,transparent_38%,transparent_62%,rgba(34,211,238,0.08)_100%)]'
                  : 'bg-[linear-gradient(155deg,rgba(255,255,255,0.06)_0%,transparent_40%,transparent_60%,rgba(139,92,246,0.06)_100%)]',
              )}
            />
            {/* 角部光斑 */}
            <div
              className={cn(
                'absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition-opacity duration-500',
                selected
                  ? 'bg-cyan-400/45 opacity-100'
                  : isFull
                    ? 'bg-amber-400/40 opacity-60 group-hover:opacity-100'
                    : completed
                      ? 'bg-emerald-400/30 opacity-60 group-hover:opacity-100'
                      : 'bg-cyan-500/22 opacity-60',
              )}
            />
            <div
              className={cn(
                'absolute -bottom-10 -left-8 h-32 w-32 rounded-full blur-2xl transition-opacity duration-500',
                selected
                  ? 'bg-violet-500/50 opacity-100'
                  : isFull
                    ? 'bg-orange-500/30 opacity-60'
                    : 'bg-violet-600/28 opacity-60',
              )}
            />
            {/* 径向氛围 */}
            <div
              className={cn(
                'absolute inset-0',
                isFull && !selected
                  ? 'bg-[radial-gradient(ellipse_85%_70%_at_35%_15%,rgba(251,191,36,0.34),transparent_58%)]'
                  : completed && !selected
                    ? 'bg-[radial-gradient(ellipse_85%_70%_at_35%_15%,rgba(52,211,153,0.28),transparent_58%)]'
                    : 'bg-[radial-gradient(ellipse_85%_70%_at_35%_15%,rgba(139,92,246,0.28),transparent_58%)]'
              )}
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_75%_85%,rgba(34,211,238,0.18),transparent_52%)]" />
            {/* 微网格 */}
            <div
              className="absolute inset-0 opacity-[0.35] mix-blend-overlay"
              style={{
                backgroundImage: `linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px),
                  linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)`,
                backgroundSize: '10px 10px',
              }}
            />
            {/* 底边微光条 */}
            <div
              className={cn(
                'absolute inset-x-3 bottom-0 h-px bg-gradient-to-r from-transparent to-transparent',
                selected
                  ? 'via-cyan-400/55'
                  : isFull
                    ? 'via-amber-300/70 group-hover:via-amber-200/80'
                    : completed
                      ? 'via-emerald-400/55 group-hover:via-emerald-300/65'
                      : 'via-violet-400/40 group-hover:via-cyan-400/45',
              )}
            />
            {/* hover 扫光（一次） */}
            <div
              className="absolute inset-0 opacity-0 bg-[length:200%_100%] bg-[linear-gradient(105deg,transparent_40%,rgba(255,255,255,0.18)_50%,transparent_60%)] group-hover:animate-sheen-sweep-once"
            />
          </div>
          <motion.span
            className="relative z-10 flex h-5 w-5 items-center justify-center will-change-transform"
            whileHover={!isTransitioning ? { rotate: [0, -8, 8, 0], scale: 1.08 } : undefined}
            transition={{ type: 'spring', stiffness: 400, damping: 18 }}
          >
            <FontAwesomeIcon
              icon={
                completed && !selected
                  ? isFull
                    ? faTrophy
                    : faCircleCheck
                  : faWandMagicSparkles
              }
              className={cn(
                'h-5 w-5 transition-colors duration-300',
                selected
                  ? 'text-cyan-300'
                  : isFull
                    ? 'text-amber-300'
                    : completed
                      ? 'text-emerald-300'
                      : 'text-zinc-300 group-hover:text-cyan-200',
              )}
            />
          </motion.span>
          <span
            className={cn(
              'relative z-10 font-display text-sm font-semibold transition-colors duration-300',
              selected
                ? 'text-white'
                : isFull
                  ? 'text-amber-50 group-hover:text-white'
                  : completed
                    ? 'text-emerald-50 group-hover:text-white'
                    : 'text-zinc-200 group-hover:text-white',
            )}
          >
            {unit.label}
          </span>
          <span
            className={cn(
              'relative z-10 flex h-5 items-center justify-center gap-1.5 text-[10px] font-medium uppercase tracking-wider',
              completed && !selected
                ? isFull
                  ? 'text-amber-300/95'
                  : 'text-emerald-400/90'
                : 'pointer-events-none text-transparent select-none'
            )}
            aria-hidden={!(completed && !selected)}
          >
            {completed && !selected ? (
              <>
                <span>{doneLabel}</span>
                {showCount ? (
                  <span
                    className={cn(
                      'inline-flex min-w-[1.5rem] items-center justify-center rounded-md px-1.5 py-0.5 text-[13px] font-bold leading-none tabular-nums tracking-tight normal-case shadow-sm',
                      isFull
                        ? 'bg-amber-400 text-amber-950 shadow-amber-400/40'
                        : 'bg-emerald-400 text-emerald-950 shadow-emerald-400/40'
                    )}
                  >
                    ×{perfectCount}
                  </span>
                ) : null}
              </>
            ) : (
              translations.locked
            )}
          </span>
        </motion.button>
      )}
    </motion.li>
  );
});
