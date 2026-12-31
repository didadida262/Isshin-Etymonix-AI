import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAppLanguage } from '../context/AppLanguageContext';
import { cn } from '../lib/cn';
import type { MonthSummaryDto } from '../lib/studyApi';
import { DailyFullRoundsChart } from './DailyFullRoundsChart';

interface MonthSummaryModalProps {
  open: boolean;
  summary: MonthSummaryDto | null;
  onClose: () => void;
}

const COPY = {
  zh: {
    kicker: '月度总结',
    title: (month: string) => `${month}练习回顾`,
    close: '关闭',
    confirm: '开始新的一月',
    cleared: '通关单元',
    passes: '通关次数',
    days: '练习天数',
    accuracy: '全量正确率',
    answers: '全量答题',
    fullRounds: '全量练习',
    strikeClears: '直击清池',
    practiced: '练过的单元',
    repeat: '多次通关',
    clearedList: '通关单元',
    ielts: '雅思',
    weixiaolv: '韦小绿',
    times: (n: number) => (n > 1 ? `×${n}` : ''),
    emptyCleared: '这个月还没有单元通关。',
  },
  en: {
    kicker: 'MONTHLY RECAP',
    title: (month: string) => `${month} recap`,
    close: 'Close',
    confirm: 'Start the new month',
    cleared: 'Units cleared',
    passes: 'Clear count',
    days: 'Practice days',
    accuracy: 'Full accuracy',
    answers: 'Full answers',
    fullRounds: 'Full rounds',
    strikeClears: 'Strike clears',
    practiced: 'Units practiced',
    repeat: 'Cleared more than once',
    clearedList: 'Cleared units',
    ielts: 'IELTS',
    weixiaolv: 'Roots',
    times: (n: number) => (n > 1 ? `×${n}` : ''),
    emptyCleared: 'No units were cleared this month.',
  },
} as const;

export function formatMonthLabel(monthKey: string, lang: 'zh' | 'en'): string {
  const [year, month] = monthKey.split('-').map((part) => Number(part));
  if (!year || !month) return monthKey;
  if (lang === 'zh') return `${year}年${month}月`;
  return new Date(year, month - 1, 1).toLocaleString('en', {
    month: 'long',
    year: 'numeric',
  });
}

export function MonthSummaryStats({ summary }: { summary: MonthSummaryDto }) {
  const { lang } = useAppLanguage();
  const t = COPY[lang];
  const accuracyPct =
    summary.total_answers > 0 ? `${Math.round(summary.accuracy * 100)}%` : '—';

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile
          accent
          label={t.cleared}
          value={String(summary.cleared_unit_count)}
        />
        <StatTile label={t.passes} value={String(summary.pass_count)} />
        <StatTile label={t.days} value={String(summary.practice_days)} />
        <StatTile label={t.accuracy} value={accuracyPct} />
      </div>

      <div className="mt-3">
        <div className="mb-2 text-xs font-medium text-zinc-400">
          {t.clearedList}
        </div>
        {summary.cleared_units.length === 0 ? (
          <p className="text-sm text-zinc-500">{t.emptyCleared}</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {summary.cleared_units.map((unit) => (
              <span
                key={unit.unit_id}
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-1 text-[11px]',
                  unit.pass_count > 1
                    ? 'border-amber-400/30 bg-amber-950/30 text-amber-100'
                    : 'border-emerald-400/25 bg-emerald-950/25 text-emerald-100'
                )}
              >
                {unit.library === 'ielts' ? t.ielts : t.weixiaolv} {unit.unit_no}
                {t.times(unit.pass_count) ? ` ${t.times(unit.pass_count)}` : ''}
              </span>
            ))}
          </div>
        )}
      </div>

      {summary.repeat_cleared_unit_count > 0 ? (
        <p className="mt-3 text-xs text-amber-200/80">
          {t.repeat} · {summary.repeat_cleared_unit_count}
        </p>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label={t.answers} value={String(summary.total_answers)} />
        <StatTile label={t.fullRounds} value={String(summary.full_rounds)} />
        <StatTile label={t.strikeClears} value={String(summary.strike_clears)} />
        <StatTile
          label={t.practiced}
          value={String(summary.practiced_unit_count)}
        />
      </div>

      <DailyFullRoundsChart days={summary.daily_full_rounds ?? []} />
    </>
  );
}

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border px-3 py-2.5',
        accent
          ? 'border-amber-400/25 bg-amber-950/25'
          : 'border-white/[0.08] bg-white/[0.03]'
      )}
    >
      <div
        className={cn(
          'text-xl font-semibold tabular-nums tracking-tight',
          accent ? 'text-amber-200' : 'text-white'
        )}
      >
        {value}
      </div>
      <div className="mt-1 text-[11px] text-zinc-400">{label}</div>
    </div>
  );
}

export function MonthSummaryModal({
  open,
  summary,
  onClose,
}: MonthSummaryModalProps) {
  const { lang } = useAppLanguage();
  const t = COPY[lang];
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && summary ? (
        <motion.div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal
            aria-label={t.title(formatMonthLabel(summary.month_key, lang))}
            className="flex max-h-[min(92vh,860px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <header className="flex items-start justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
              <div>
                <div className="text-[11px] font-semibold tracking-[0.18em] text-cyan-300/80">
                  {t.kicker}
                </div>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  {t.title(formatMonthLabel(summary.month_key, lang))}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200"
              >
                <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <MonthSummaryStats summary={summary} />
            </div>

            <footer className="border-t border-white/[0.08] px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-cyan-300/40 bg-cyan-950/50 text-sm font-semibold text-cyan-50 transition-colors hover:bg-cyan-900/50"
              >
                {t.confirm}
              </button>
            </footer>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
