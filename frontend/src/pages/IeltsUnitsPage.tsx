import {
  faArrowLeft,
  faCircleCheck,
  faGlobe,
  faLock,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { motion, useReducedMotion } from 'framer-motion';
import React, { useEffect, useRef, useState } from 'react';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { SettingsButton } from '../components/SettingsButton';
import { SiteBrand } from '../components/SiteBrand';
import { UnitsGridLoading } from '../components/UnitsGridLoading';
import { UserMenu } from '../components/UserMenu';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import { useSettingsModal } from '../context/SettingsModalContext';
import { IELTS_CHAPTERS } from '../data/ieltsChapters';
import { ieltsUnitIcon } from '../data/ieltsUnitIcons';
import ieltsIndex from '../data/ielts/index.json';
import { fetchTodayCompletedUnits } from '../lib/studyApi';
import type { RootUnit } from '../types/rootUnit';
import { cn } from '../lib/cn';

function buildIeltsUnits(): RootUnit[] {
  const counts = new Map(
    (ieltsIndex as Array<{ unitNo: number; wordCount: number }>).map((u) => [
      u.unitNo,
      u.wordCount,
    ])
  );
  return IELTS_CHAPTERS.map((ch) => ({
    id: 1000 + ch.unitNo,
    unitNo: ch.unitNo,
    label: ch.title,
    locked: false,
    wordCount: counts.get(ch.unitNo),
  }));
}

/** 略增高以容纳更大标题字号 */
const CARD_MIN_H = 'min-h-[104px] sm:min-h-[118px] md:min-h-[128px] lg:min-h-[136px]';

const TRANSLATIONS = {
  zh: {
    title: '雅思核心词库',
    locked: '锁定',
    words: '词',
    completed: '已完成',
    back: '返回首页',
    lang: 'EN',
    enteringTitle: '进入单元',
    enteringHint: (label: string) => `正在打开 ${label}…`,
  },
  en: {
    title: 'IELTS Core',
    locked: 'LOCKED',
    words: 'words',
    completed: 'Done',
    back: 'Back home',
    lang: '中',
    enteringTitle: 'Opening unit',
    enteringHint: (label: string) => `Opening ${label}…`,
  },
} as const;

/** 让 loading 先上屏，再跳转，避免瞬时切页看不到反馈 */
const ENTER_NAV_DELAY_MS = 320;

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

  const [units] = useState<RootUnit[]>(() => buildIeltsUnits());
  const [completedIds, setCompletedIds] = useState<Set<number>>(() => new Set());
  const [entering, setEntering] = useState<{ unitNo: number; label: string } | null>(
    null
  );
  const navTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (navTimerRef.current !== null) window.clearTimeout(navTimerRef.current);
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const token = await getAccessToken();
      if (!token || !mounted) return;
      const data = await fetchTodayCompletedUnits(token);
      if (!mounted || !data) return;
      setCompletedIds(new Set(data.unit_ids));
    })();
    return () => {
      mounted = false;
    };
  }, [getAccessToken]);

  const openUnit = (unit: RootUnit) => {
    if (unit.locked || entering) return;
    setEntering({ unitNo: unit.unitNo, label: unit.label });
    const delay = reduceMotion ? 0 : ENTER_NAV_DELAY_MS;
    navTimerRef.current = window.setTimeout(() => {
      onOpenUnit(unit.unitNo);
    }, delay);
  };

  return (
    <div className="relative flex h-screen min-h-0 flex-col bg-zinc-950 text-zinc-100">
      <AmbientBackdrop />

      <header className="relative z-20 flex w-full shrink-0 items-center border-b border-white/[0.08] bg-zinc-950/20 px-4 py-3 backdrop-blur-md md:px-6 md:py-4">
        <SiteBrand title={t.title} logoClassName="h-11 w-auto md:h-12" />
      </header>

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1">
        <aside
          className="relative z-30 flex w-14 shrink-0 flex-col items-center border-r border-white/[0.08] bg-zinc-950/40 py-4 backdrop-blur-md md:w-16"
          aria-label="toolbar"
        >
          <div className="mt-auto flex flex-col items-center gap-3 pb-2 md:pb-4">
            <UserMenu menuPlacement="right-end" />
            <SettingsButton onClick={openSettings} />
            <button
              type="button"
              onClick={toggleLang}
              disabled={!!entering}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FontAwesomeIcon icon={faGlobe} className="h-4 w-4 text-cyan-400" />
            </button>
            <button
              type="button"
              onClick={onBack}
              disabled={!!entering}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
              title={t.back}
              aria-label={t.back}
            >
              <FontAwesomeIcon icon={faArrowLeft} className="h-4 w-4" />
            </button>
          </div>
        </aside>

        <main className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-4 sm:py-5 md:px-6">
            {entering ? (
              <UnitsGridLoading
                className="min-h-[60vh]"
                title={t.enteringTitle}
                hint={t.enteringHint(entering.label)}
              />
            ) : (
              <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                {units.map((unit, index) => (
                  <UnitCard
                    key={unit.id}
                    unit={unit}
                    index={index}
                    lockedLabel={t.locked}
                    wordsLabel={t.words}
                    completedLabel={t.completed}
                    completed={completedIds.has(unit.id)}
                    reduceMotion={!!reduceMotion}
                    onOpen={() => openUnit(unit)}
                  />
                ))}
              </ul>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

const UnitCard = React.memo(function UnitCard({
  unit,
  index,
  lockedLabel,
  wordsLabel,
  completedLabel,
  completed,
  reduceMotion,
  onOpen,
}: {
  unit: RootUnit;
  index: number;
  lockedLabel: string;
  wordsLabel: string;
  completedLabel: string;
  completed: boolean;
  reduceMotion: boolean;
  onOpen: () => void;
}) {
  const locked = unit.locked;

  if (locked) {
    return (
      <li className="min-w-0">
        <button
          type="button"
          disabled
          className={cn(
            'group relative flex w-full flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-center md:py-4',
            CARD_MIN_H,
            'cursor-not-allowed border border-zinc-600/45 bg-gradient-to-b from-zinc-800/95 to-zinc-900/98 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
          )}
        >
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
      </li>
    );
  }

  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: 'spring',
        stiffness: 520,
        damping: 20,
        mass: 0.52,
        delay: reduceMotion ? 0 : index * 0.012,
      }}
      className="min-w-0"
    >
      <motion.button
        type="button"
        onClick={onOpen}
        whileHover={{
          y: -4,
          scale: 1.04,
          transition: { type: 'spring', stiffness: 420, damping: 22 },
        }}
        whileTap={{ scale: 0.97 }}
        className={cn(
          'group relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border px-3 py-4 text-center md:py-4',
          'outline-none transition-all duration-500',
          CARD_MIN_H,
          completed
            ? 'border-emerald-400/55 bg-emerald-950/20 shadow-[0_0_28px_-8px_rgba(52,211,153,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-emerald-300/70'
            : 'border-white/20 bg-white/[0.02] hover:border-cyan-400/40 hover:bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
        )}
      >
        {completed ? (
          <span
            className="absolute right-2 top-2 z-20 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] text-white shadow-lg shadow-emerald-500/35"
            title={completedLabel}
            aria-label={completedLabel}
          >
            <FontAwesomeIcon icon={faCircleCheck} />
          </span>
        ) : null}

        <div
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-xl"
          aria-hidden
        >
          <div
            className={cn(
              'absolute inset-0 bg-gradient-to-br opacity-80 transition-all duration-700 group-hover:opacity-100',
              completed
                ? 'from-emerald-600/25 via-zinc-900/80 to-cyan-600/20'
                : 'from-violet-600/15 via-zinc-900/80 to-cyan-600/15'
            )}
          />
          <div className="absolute inset-0 rounded-xl bg-[linear-gradient(155deg,rgba(255,255,255,0.06)_0%,transparent_40%,transparent_60%,rgba(139,92,246,0.06)_100%)] opacity-80" />
          <div
            className={cn(
              'absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl opacity-60 transition-opacity duration-500 group-hover:opacity-100',
              completed ? 'bg-emerald-400/30' : 'bg-cyan-500/22'
            )}
          />
          <div className="absolute -bottom-10 -left-8 h-32 w-32 rounded-full bg-violet-600/28 blur-2xl opacity-60 transition-opacity duration-500 group-hover:opacity-100" />
          <div
            className={cn(
              'absolute inset-0',
              completed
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
              completed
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
              completed
                ? 'text-emerald-300'
                : 'text-zinc-300 group-hover:text-cyan-200'
            )}
          />
        </motion.span>

        <span
          className={cn(
            'relative z-10 font-display text-base font-semibold transition-colors duration-300 md:text-lg',
            completed
              ? 'text-emerald-50 group-hover:text-white'
              : 'text-zinc-200 group-hover:text-white'
          )}
        >
          {unit.label}
        </span>

        <span
          className={cn(
            'relative z-10 flex h-4 items-center justify-center text-xs font-medium uppercase tracking-wider',
            completed ? 'text-emerald-400/90' : 'pointer-events-none text-transparent select-none'
          )}
          aria-hidden={!completed}
        >
          {completed ? completedLabel : lockedLabel}
        </span>

        {typeof unit.wordCount === 'number' ? (
          <span
            className={cn(
              'pointer-events-none absolute bottom-2 right-2.5 z-10 text-xs uppercase tracking-wider',
              completed ? 'text-emerald-500/80' : 'text-zinc-500'
            )}
          >
            {unit.wordCount} {wordsLabel}
          </span>
        ) : null}
      </motion.button>
    </motion.li>
  );
});
