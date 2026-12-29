import {
  faChevronLeft,
  faClockRotateLeft,
  faBullseye,
  faDownload,
  faFileWord,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/cn';
import {
  isPcDesktop,
  triggerBlobDownload,
} from '../lib/exportWrongWordsDoc';
import {
  displayStudyUnitNo,
  downloadWrongWordsDoc,
  fetchRoundAnswers,
  fetchRounds,
  IELTS_STUDY_UNIT_BASE,
  type AnswerLogDto,
  type StudyRoundDto,
} from '../lib/studyApi';
import { scoreBand, type ScoreBand } from '../lib/scoreGrade';
import { wrongPracticeHash } from '../lib/wrongPracticeDeck';
import { AppSpinner } from './AppSpinner';
import { UnitsGridLoading } from './UnitsGridLoading';

interface StudyLogModalProps {
  open: boolean;
  onClose: () => void;
}

const COPY = {
  zh: {
    title: '挑战记录',
    detailTitle: '本轮详情',
    empty: '还没有练习轮次。开始一轮轰炸测试后会出现在这里。',
    emptyAnswers: '这一轮还没有答词记录。',
    loadFailed: '加载失败，请稍后重试。',
    loading: '同步记录',
    loadingHint: '正在同步作答记录…',
    unit: (n: number) => `第${n}单元`,
    roundNo: (n: number) => `第 ${n} 题`,
    answers: (n: number) => `${n} 题`,
    score: (c: number, w: number) => `${c} 对 / ${w} 错`,
    hit: '对',
    miss: '错',
    accuracy: '正确率',
    word: '单词',
    root: '词根',
    yourAnswer: '你的回答',
    feedback: '评语',
    definition: '标准释义',
    correct: '正确',
    wrong: '错误',
    close: '关闭',
    back: '返回列表',
    loadMore: '加载更多',
    exportWrong: '导出错误词',
    exportEmpty: '本轮没有错误词',
    exportFailed: '导出失败，请稍后重试',
    practiceWrong: '错题练习',
    practiceEmpty: '本轮没有错题',
  },
  en: {
    title: 'Challenge log',
    detailTitle: 'Round detail',
    empty: 'No practice rounds yet. They appear after a bombard round.',
    emptyAnswers: 'No answers in this round yet.',
    loadFailed: 'Failed to load. Please try again.',
    loading: 'Syncing history',
    loadingHint: 'Syncing answer history…',
    unit: (n: number) => `Unit ${n}`,
    roundNo: (n: number) => `Q${n}`,
    answers: (n: number) => `${n} answers`,
    score: (c: number, w: number) => `${c} correct / ${w} wrong`,
    hit: 'OK',
    miss: 'NG',
    accuracy: 'Accuracy',
    word: 'Word',
    root: 'Root',
    yourAnswer: 'Your answer',
    feedback: 'Feedback',
    definition: 'Definition',
    correct: 'Correct',
    wrong: 'Wrong',
    close: 'Close',
    back: 'Back',
    loadMore: 'Load more',
    exportWrong: 'Export wrong words',
    exportEmpty: 'No wrong words in this round',
    exportFailed: 'Export failed. Please try again.',
    practiceWrong: 'Practice misses',
    practiceEmpty: 'No wrong words in this round',
  },
} as const;

const LOG_CARD =
  'relative overflow-hidden rounded-xl border bg-[linear-gradient(165deg,#15202b_0%,#0d141c_52%,#0a1016_100%)]';

const ACCURACY_TONE: Record<
  ScoreBand,
  { box: string; pct: string; label: string }
> = {
  excellent: {
    box: 'border border-emerald-400/55 bg-gradient-to-b from-emerald-500/25 to-emerald-700/15 shadow-[0_0_16px_-4px_rgba(52,211,153,0.5)]',
    pct: 'text-emerald-300',
    label: 'text-emerald-400/90',
  },
  good: {
    box: 'border border-cyan-400/55 bg-gradient-to-b from-cyan-500/25 to-cyan-700/15 shadow-[0_0_16px_-4px_rgba(34,211,238,0.45)]',
    pct: 'text-cyan-300',
    label: 'text-cyan-400/90',
  },
  pass: {
    box: 'border border-orange-400/55 bg-gradient-to-b from-orange-500/25 to-orange-700/15 shadow-[0_0_16px_-4px_rgba(251,146,60,0.5)]',
    pct: 'text-orange-300',
    label: 'text-orange-400/90',
  },
  fail: {
    box: 'border border-rose-400/55 bg-gradient-to-b from-rose-500/25 to-rose-700/15 shadow-[0_0_16px_-4px_rgba(244,63,94,0.5)]',
    pct: 'text-rose-200',
    label: 'text-rose-300/90',
  },
};

function formatTime(iso: string, lang: 'zh' | 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function RoundRow({
  item,
  lang,
  exporting,
  onOpen,
  onExport,
  onPractice,
}: {
  item: StudyRoundDto;
  lang: 'zh' | 'en';
  exporting: boolean;
  onOpen: () => void;
  onExport: () => void;
  onPractice: () => void;
}) {
  const t = COPY[lang];
  const answerCount = item.answer_count ?? 0;
  const total = item.correct_count + item.wrong_count;
  const accuracyPct =
    total > 0 ? Math.round((item.correct_count / total) * 100) : null;
  const accuracyTone =
    accuracyPct != null ? ACCURACY_TONE[scoreBand(accuracyPct)] : null;
  const canExport = item.wrong_count > 0;
  const canPractice = item.wrong_count > 0;

  return (
    <div
      className={cn(
        LOG_CARD,
        'group border-[#1b3a44] shadow-[0_0_22px_-14px_rgba(34,211,238,0.35)] transition-[border-color,box-shadow] hover:border-cyan-500/35 hover:shadow-[0_0_26px_-10px_rgba(34,211,238,0.45)]'
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-2 left-0 w-px bg-gradient-to-b from-transparent via-cyan-300/80 to-transparent opacity-70 transition-opacity group-hover:opacity-100"
      />
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 px-2.5 py-2.5 text-left sm:px-3.5 sm:py-3"
      >
          <p className="min-w-0 flex-1 font-display text-base font-semibold tracking-wide text-zinc-100 sm:text-lg">
            {t.unit(displayStudyUnitNo(item.unit_id))}
          </p>
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <div className="flex items-stretch overflow-hidden rounded-xl border border-cyan-950 bg-zinc-950/80">
              <div className="flex min-w-[3.25rem] flex-col items-center justify-center gap-0.5 border-r border-cyan-950 bg-emerald-500/10 px-2.5 py-1.5 sm:min-w-[3.75rem] sm:px-3">
                <span className="font-display text-lg font-bold tabular-nums leading-none text-emerald-300 sm:text-xl">
                  {item.correct_count}
                </span>
                <span className="text-[10px] font-medium uppercase tracking-wide text-emerald-400/80">
                  {t.hit}
                </span>
              </div>
              <div className="flex min-w-[3.25rem] flex-col items-center justify-center gap-0.5 bg-red-500/10 px-2.5 py-1.5 sm:min-w-[3.75rem] sm:px-3">
                <span className="font-display text-lg font-bold tabular-nums leading-none text-red-300 sm:text-xl">
                  {item.wrong_count}
                </span>
                <span className="text-[10px] font-medium uppercase tracking-wide text-red-400/80">
                  {t.miss}
                </span>
              </div>
            </div>
            {accuracyPct != null && accuracyTone ? (
              <div
                className={cn(
                  'hidden min-w-[3.25rem] flex-col items-center justify-center gap-0.5 self-stretch rounded-xl px-2.5 py-1.5 sm:flex sm:min-w-[3.75rem] sm:px-3',
                  accuracyTone.box
                )}
              >
                <span
                  className={cn(
                    'font-display text-lg font-bold tabular-nums leading-none sm:text-xl',
                    accuracyTone.pct
                  )}
                >
                  {accuracyPct}%
                </span>
                <span
                  className={cn(
                    'whitespace-nowrap text-[10px] font-medium uppercase tracking-wide',
                    accuracyTone.label
                  )}
                >
                  {t.accuracy}
                </span>
              </div>
            ) : null}
          </div>
      </button>
      <div className="flex items-center border-t border-[#1b3a44]">
        <button
          type="button"
          onClick={onOpen}
          className="flex min-w-0 flex-1 items-center justify-between px-3 py-1.5 text-[11px] text-zinc-400 transition-colors hover:bg-white/[0.04] hover:text-zinc-300 sm:px-3.5"
        >
          <span>{t.answers(answerCount)}</span>
          <span>{formatTime(item.started_at, lang)}</span>
        </button>
        <button
          type="button"
          disabled={!canPractice}
          onClick={(e) => {
            e.stopPropagation();
            onPractice();
          }}
          title={canPractice ? t.practiceWrong : t.practiceEmpty}
          aria-label={canPractice ? t.practiceWrong : t.practiceEmpty}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-rose-300/90 transition-colors hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <FontAwesomeIcon icon={faBullseye} className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={!canExport || exporting}
          onClick={(e) => {
            e.stopPropagation();
            onExport();
          }}
          title={canExport ? t.exportWrong : t.exportEmpty}
          aria-label={canExport ? t.exportWrong : t.exportEmpty}
          className="mr-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-30 sm:mr-2"
        >
          {exporting ? (
            <AppSpinner className="h-3.5 w-3.5" />
          ) : (
            <FontAwesomeIcon icon={faDownload} className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </div>
  );
}

function AnswerCard({ item, lang }: { item: AnswerLogDto; lang: 'zh' | 'en' }) {
  const t = COPY[lang];
  const ok = item.verdict.includes('正确');

  return (
    <article
      className={cn(
        LOG_CARD,
        'p-3.5',
        ok
          ? 'border-emerald-800/70 shadow-[0_0_22px_-14px_rgba(52,211,153,0.32)]'
          : 'border-rose-900/70 shadow-[0_0_22px_-14px_rgba(251,113,133,0.30)]'
      )}
    >
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-3 left-0 w-px bg-gradient-to-b from-transparent to-transparent',
          ok ? 'via-emerald-300/80' : 'via-rose-300/80'
        )}
      />
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
        <span>{t.roundNo(item.round_no)}</span>
        <span>·</span>
        <span>{formatTime(item.created_at, lang)}</span>
        <span
          className={cn(
            'ml-auto rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
            ok
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/35 bg-red-500/10 text-red-300'
          )}
        >
          {ok ? t.correct : t.wrong}
        </span>
      </div>

      <h3 className="mt-2 font-display text-base font-semibold text-cyan-50">
        {item.word}
      </h3>
      <p className="mt-0.5 text-xs text-zinc-400">
        {t.root}: <span className="text-cyan-300/90">{item.root}</span>
        {item.root_meaning ? ` · ${item.root_meaning}` : ''}
      </p>
      {item.definition ? (
        <p className="mt-2 text-xs leading-relaxed text-zinc-500">
          <span className="text-zinc-600">{t.definition}: </span>
          {item.definition}
        </p>
      ) : null}

      <div className="mt-3 space-y-2 border-t border-white/[0.06] pt-3">
        <div>
          <p className="text-[10px] uppercase tracking-wide text-zinc-600">
            {t.yourAnswer}
          </p>
          <p className="mt-0.5 whitespace-pre-wrap text-sm text-zinc-200">
            {item.user_explanation}
          </p>
        </div>
        {item.feedback ? (
          <div>
            <p className="text-[10px] uppercase tracking-wide text-zinc-600">
              {t.feedback}
            </p>
            <p className="mt-0.5 whitespace-pre-wrap text-sm text-zinc-300">
              {item.feedback}
            </p>
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function StudyLogModal({ open, onClose }: StudyLogModalProps) {
  const { lang } = useAppLanguage();
  const t = COPY[lang];
  const { getAccessToken } = useAuth();
  const [rounds, setRounds] = useState<StudyRoundDto[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<StudyRoundDto | null>(null);
  const [answers, setAnswers] = useState<AnswerLogDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportingRoundId, setExportingRoundId] = useState<string | null>(null);
  const [exportHint, setExportHint] = useState('');
  const [isPc, setIsPc] = useState(false);
  /** 1 = list→detail, -1 = detail→list */
  const [slideDir, setSlideDir] = useState(1);

  useEffect(() => {
    const sync = () => setIsPc(isPcDesktop());
    sync();
    const mq = window.matchMedia('(min-width: 768px) and (pointer: fine)');
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const loadRounds = useCallback(
    async (offset: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError('');
      try {
        const token = await getAccessToken();
        if (!token) {
          setError(t.loadFailed);
          return;
        }
        const data = await fetchRounds(token, { limit: 20, offset });
        if (!data) {
          setError(t.loadFailed);
          return;
        }
        // 仅展示已正常结束的回合（未完成不入库 / 不显示）
        const items = data.items.filter((r) => r.ended_at != null);
        setTotal(data.total);
        setRounds((prev) => (append ? [...prev, ...items] : items));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [getAccessToken, t.loadFailed]
  );

  const openRound = useCallback(
    async (round: StudyRoundDto) => {
      setSlideDir(1);
      setSelected(round);
      setAnswers([]);
      setLoadingDetail(true);
      setError('');
      setExportHint('');
      try {
        const token = await getAccessToken();
        if (!token) {
          setError(t.loadFailed);
          return;
        }
        const data = await fetchRoundAnswers(token, round.id);
        if (!data) {
          setError(t.loadFailed);
          return;
        }
        setAnswers(data.items);
      } finally {
        setLoadingDetail(false);
      }
    },
    [getAccessToken, t.loadFailed]
  );

  const backToList = useCallback(() => {
    setSlideDir(-1);
    setSelected(null);
    setAnswers([]);
    setError('');
    setExportHint('');
  }, []);

  const startWrongPractice = useCallback(
    (round: StudyRoundDto) => {
      if (round.wrong_count <= 0) {
        setExportHint(t.practiceEmpty);
        return;
      }
      const unitNo = displayStudyUnitNo(round.unit_id);
      const library =
        round.unit_id >= IELTS_STUDY_UNIT_BASE ? 'ielts' : 'weixiaolv';
      onClose();
      window.location.hash = wrongPracticeHash({
        unitNo,
        library,
        roundId: round.id,
      });
    },
    [onClose, t.practiceEmpty]
  );

  const exportWrong = useCallback(
    async (round: StudyRoundDto) => {
      if (exporting) return;
      if (round.wrong_count <= 0) {
        setExportHint(t.exportEmpty);
        return;
      }
      setExporting(true);
      setExportingRoundId(round.id);
      setExportHint('');
      try {
        const token = await getAccessToken();
        if (!token) {
          setExportHint(t.exportFailed);
          return;
        }
        const file = await downloadWrongWordsDoc(token, round.id, lang);
        if (!file) {
          setExportHint(t.exportFailed);
          return;
        }
        triggerBlobDownload(file.blob, file.filename);
      } finally {
        setExporting(false);
        setExportingRoundId(null);
      }
    },
    [exporting, getAccessToken, lang, t.exportEmpty, t.exportFailed]
  );

  useEffect(() => {
    if (!open) return;
    setSelected(null);
    setAnswers([]);
    setSlideDir(1);
    void loadRounds(0, false);
  }, [open, loadRounds]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selected) backToList();
      else onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose, selected, backToList]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const hasMore = rounds.length < total;
  const inDetail = !!selected;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px] sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal
            aria-label={inDetail ? t.detailTitle : t.title}
            className="flex h-[min(88vh,800px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#1a333c] bg-[#070b10] shadow-[0_0_48px_rgba(34,211,238,0.10),0_25px_50px_-12px_rgba(0,0,0,0.65)]"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[#163038] px-4">
              <AnimatePresence mode="wait" initial={false}>
                {inDetail ? (
                  <motion.button
                    key="back"
                    type="button"
                    onClick={backToList}
                    aria-label={t.back}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.16 }}
                  >
                    <FontAwesomeIcon icon={faChevronLeft} className="h-3.5 w-3.5" />
                  </motion.button>
                ) : (
                  <motion.span
                    key="icon"
                    className="inline-flex h-8 w-8 items-center justify-center"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                  >
                    <FontAwesomeIcon
                      icon={faClockRotateLeft}
                      className="h-4 w-4 text-cyan-400"
                    />
                  </motion.span>
                )}
              </AnimatePresence>
              <div className="min-w-0 flex-1 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.h2
                    key={inDetail ? 'detail' : 'list'}
                    className="truncate font-display text-sm font-semibold text-white"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                  >
                    {inDetail ? t.detailTitle : t.title}
                    {!inDetail && total > 0 ? (
                      <span className="ml-2 text-xs font-normal text-zinc-500">
                        ({total})
                      </span>
                    ) : null}
                    {inDetail && selected ? (
                      <span className="ml-2 text-xs font-normal text-zinc-500">
                        {t.unit(displayStudyUnitNo(selected.unit_id))} ·{' '}
                        {t.score(selected.correct_count, selected.wrong_count)}
                      </span>
                    ) : null}
                  </motion.h2>
                </AnimatePresence>
              </div>
              {inDetail && selected ? (
                <button
                  type="button"
                  disabled={selected.wrong_count <= 0}
                  onClick={() => startWrongPractice(selected)}
                  title={
                    selected.wrong_count <= 0 ? t.practiceEmpty : t.practiceWrong
                  }
                  aria-label={
                    selected.wrong_count <= 0 ? t.practiceEmpty : t.practiceWrong
                  }
                  className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/25 text-rose-200 transition-colors hover:bg-rose-500/10 hover:text-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FontAwesomeIcon icon={faBullseye} className="h-3.5 w-3.5" />
                </button>
              ) : null}
              {inDetail && isPc && selected ? (
                <button
                  type="button"
                  disabled={exporting || selected.wrong_count <= 0}
                  onClick={() => selected && void exportWrong(selected)}
                  title={
                    selected.wrong_count <= 0 ? t.exportEmpty : t.exportWrong
                  }
                  className="mr-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs text-zinc-300 transition-colors hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {exporting ? (
                    <AppSpinner className="h-3.5 w-3.5" />
                  ) : (
                    <FontAwesomeIcon icon={faFileWord} className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">{t.exportWrong}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200"
              >
                <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
              </button>
            </header>
            {exportHint ? (
              <p className="border-b border-white/[0.06] px-4 py-1.5 text-center text-[11px] text-amber-300/90">
                {exportHint}
              </p>
            ) : null}

            <div className="relative min-h-0 flex-1 overflow-hidden">
              <AnimatePresence mode="wait" initial={false} custom={slideDir}>
                <motion.div
                  key={inDetail ? `detail-${selected?.id ?? 'x'}` : 'list'}
                  className="absolute inset-0 overflow-y-auto bg-[#05080c] px-4 py-3"
                  custom={slideDir}
                  variants={{
                    enter: (dir: number) => ({
                      opacity: 0,
                      x: dir > 0 ? 28 : -28,
                    }),
                    center: { opacity: 1, x: 0 },
                    exit: (dir: number) => ({
                      opacity: 0,
                      x: dir > 0 ? -28 : 28,
                    }),
                  }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {inDetail ? (
                    loadingDetail ? (
                      <UnitsGridLoading
                        density="panel"
                        className="h-full min-h-0"
                        title={t.loading}
                        hint={t.loadingHint}
                      />
                    ) : error ? (
                      <p className="py-12 text-center text-sm text-red-300/90">{error}</p>
                    ) : answers.length === 0 ? (
                      <p className="py-12 text-center text-sm text-zinc-500">
                        {t.emptyAnswers}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {answers.map((item) => (
                          <AnswerCard key={item.id} item={item} lang={lang} />
                        ))}
                      </div>
                    )
                  ) : loading ? (
                    <UnitsGridLoading
                      density="panel"
                      className="h-full min-h-0"
                      title={t.loading}
                      hint={t.loadingHint}
                    />
                  ) : error ? (
                    <p className="py-12 text-center text-sm text-red-300/90">{error}</p>
                  ) : rounds.length === 0 ? (
                    <p className="py-12 text-center text-sm text-zinc-500">{t.empty}</p>
                  ) : (
                    <div className="space-y-3">
                      {rounds.map((item) => (
                        <RoundRow
                          key={item.id}
                          item={item}
                          lang={lang}
                          exporting={exportingRoundId === item.id}
                          onOpen={() => void openRound(item)}
                          onExport={() => void exportWrong(item)}
                          onPractice={() => startWrongPractice(item)}
                        />
                      ))}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {!inDetail && hasMore && !loading && !error ? (
              <div className="shrink-0 border-t border-[#163038] p-3">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void loadRounds(rounds.length, true)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#1b3a44] bg-[#0d141c] px-3 py-2 text-sm text-cyan-100/90 transition-colors hover:border-cyan-500/35 hover:bg-cyan-500/10 disabled:opacity-60"
                >
                  {loadingMore ? (
                    <AppSpinner className="h-3.5 w-3.5" />
                  ) : null}
                  {t.loadMore}
                </button>
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
