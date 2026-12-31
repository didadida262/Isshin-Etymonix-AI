import { faChartColumn, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/cn';
import {
  fetchMonthHistory,
  fetchMonthSummary,
  type MonthHistoryItemDto,
  type MonthSummaryDto,
} from '../lib/studyApi';
import { AppSpinner } from './AppSpinner';
import { formatMonthLabel, MonthSummaryStats } from './MonthSummaryModal';

interface StatsHistoryModalProps {
  open: boolean;
  onClose: () => void;
}

const COPY = {
  zh: {
    title: '月度统计',
    close: '关闭',
    loading: '加载统计',
    empty: '还没有可查看的月度记录。完成一次全量练习后会出现在这里。',
    loadFailed: '加载失败，请稍后重试。',
    current: '本月',
    cleared: (n: number) => `通关 ${n}`,
  },
  en: {
    title: 'Monthly stats',
    close: 'Close',
    loading: 'Loading stats',
    empty: 'No monthly records yet. They appear after a full practice round.',
    loadFailed: 'Failed to load. Please try again.',
    current: 'This month',
    cleared: (n: number) => `${n} cleared`,
  },
} as const;

export function StatsHistoryModal({ open, onClose }: StatsHistoryModalProps) {
  const { lang } = useAppLanguage();
  const { getAccessToken } = useAuth();
  const t = COPY[lang];
  const [months, setMonths] = useState<MonthHistoryItemDto[]>([]);
  const [currentMonthKey, setCurrentMonthKey] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [summary, setSummary] = useState<MonthSummaryDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadMonth = useCallback(
    async (monthKey: string) => {
      const token = await getAccessToken();
      if (!token) {
        setError(t.loadFailed);
        return;
      }
      const dto = await fetchMonthSummary(token, monthKey);
      if (!dto) {
        setError(t.loadFailed);
        setSummary(null);
        return;
      }
      setSummary(dto);
    },
    [getAccessToken, t.loadFailed]
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError('');
      setSummary(null);
      const token = await getAccessToken();
      if (!token) {
        if (!cancelled) {
          setError(t.loadFailed);
          setLoading(false);
        }
        return;
      }
      const history = await fetchMonthHistory(token);
      if (cancelled) return;
      if (!history) {
        setError(t.loadFailed);
        setMonths([]);
        setLoading(false);
        return;
      }
      setMonths(history.months);
      setCurrentMonthKey(history.current_month_key);
      const first = history.months[0]?.month_key ?? null;
      setSelectedKey(first);
      if (first) {
        const dto = await fetchMonthSummary(token, first);
        if (cancelled) return;
        if (!dto) setError(t.loadFailed);
        setSummary(dto);
      }
      setLoading(false);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [getAccessToken, open, t.loadFailed]);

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
      {open ? (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm sm:p-6"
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
            aria-label={t.title}
            className="flex h-[min(88vh,760px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <header className="flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.08] px-4">
              <FontAwesomeIcon
                icon={faChartColumn}
                className="h-4 w-4 text-zinc-400"
              />
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                {t.title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200"
              >
                <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
              </button>
            </header>

            {loading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-zinc-400">
                <AppSpinner className="h-5 w-5" />
                {t.loading}
              </div>
            ) : error ? (
              <div className="flex flex-1 items-center justify-center px-6 text-sm text-rose-300">
                {error}
              </div>
            ) : months.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-zinc-500">
                {t.empty}
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                <aside className="flex shrink-0 gap-2 overflow-x-auto border-b border-white/[0.08] p-3 md:w-52 md:flex-col md:overflow-y-auto md:border-b-0 md:border-r">
                  {months.map((item) => {
                    const active = item.month_key === selectedKey;
                    return (
                      <button
                        key={item.month_key}
                        type="button"
                        onClick={() => {
                          setSelectedKey(item.month_key);
                          setError('');
                          void loadMonth(item.month_key);
                        }}
                        className={cn(
                          'min-w-[8.5rem] rounded-xl border px-3 py-2 text-left transition-colors md:min-w-0',
                          active
                            ? 'border-cyan-400/35 bg-cyan-950/35 text-cyan-50'
                            : 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.06]'
                        )}
                      >
                        <div className="text-sm font-medium">
                          {formatMonthLabel(item.month_key, lang)}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-400">
                          {item.month_key === currentMonthKey
                            ? t.current
                            : t.cleared(item.cleared_unit_count)}
                        </div>
                      </button>
                    );
                  })}
                </aside>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                  {summary ? (
                    <>
                      <h3 className="mb-3 text-base font-semibold text-white">
                        {formatMonthLabel(summary.month_key, lang)}
                      </h3>
                      <MonthSummaryStats summary={summary} />
                    </>
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                      {t.loading}
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
