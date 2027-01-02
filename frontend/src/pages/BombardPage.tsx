import {
  faArrowLeft,
  faBolt,
  faEye,
  faEyeSlash,
  faGlobe,
  faListOl,
  faPause,
  faPen,
  faPlay,
  faStop,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { BombardBackdrop } from '../components/BombardBackdrop';
import { FinaleOverlay } from '../components/FinaleOverlay';
import { PracticeModeBanner } from '../components/PracticeModeBanner';
import { Scoreboard } from '../components/Scoreboard';
import { SettingsButton } from '../components/SettingsButton';
import { StatsButton } from '../components/StatsButton';
import { StudyLogButton } from '../components/StudyLogButton';
import { TiltLogo } from '../components/TiltLogo';
import { AppSpinner } from '../components/AppSpinner';
import { UnitsGridLoading } from '../components/UnitsGridLoading';
import { UserMenu } from '../components/UserMenu';
import { WordNoteModal } from '../components/WordNoteModal';
import { useAuth } from '../context/AuthContext';
import brainLogoUrl from '../assets/brain.png';
import logoUrl from '../assets/logo_Isshin-Etymonix-AI.png';
import {
  isSequentialPractice,
  useGameSession,
  type PracticeMode,
} from '../context/GameSessionContext';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useSettingsModal } from '../context/SettingsModalContext';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import React from 'react';
import {
  CARD_CENTER_MOVE_MS,
  CARD_SCROLL_SETTLE_MS,
  cardRefKey,
  computeCardFocusTransform,
  getFocusSafeArea,
  type CardFocusTransform,
} from '../lib/cardFocusLayout';
import { APP_HEADER_INSET } from '../lib/appChrome';
import { cn } from '../lib/cn';
import { copyTextToClipboard } from '../lib/copyText';
import type { VocabLibrary } from '../lib/contentApi';
import { loadUnitData, type RootGroup, type WordItem } from '../lib/loadUnitData';
import {
  fetchWordNotes,
  saveWordNote,
  wordNoteKey,
} from '../lib/noteApi';
import { preloadBrainLogo } from '../lib/preloadBrainLogo';
import {
  abandonStudyRound,
  createStudyRound,
  endStudyRound,
  fetchRoundAnswers,
  fetchWrongPool,
  fullWrongTolerance,
  recordAnswer,
  studyWordKey,
} from '../lib/studyApi';
import { buildWrongPracticeDeck } from '../lib/wrongPracticeDeck';

/* ── 卡牌：竖版 2:3，卡背参考图二 ── */
const CARD_ASPECT = 'aspect-[2/3]';

/** 固定宽度 + 比例，避免 grid 列宽撑高卡牌 */
/** 外层勿用 overflow-hidden：3D 翻转时牌面会超出盒子，会被裁掉 */
const CARD_WRAPPER =
  'relative w-[9rem] shrink-0 overflow-visible rounded-xl aspect-[2/3] sm:w-[9.75rem] md:w-[10.5rem] lg:w-[11.25rem]';

const CARD_BASE =
  'relative h-full w-full overflow-hidden rounded-xl border border-cyan-400/35 bg-[#050a0f] shadow-[0_0_18px_rgba(0,242,255,0.12)]';

const CARD_FRONT_BASE =
  'relative h-full w-full overflow-hidden rounded-xl border border-cyan-400/30 bg-[#050a0f] shadow-[0_0_14px_rgba(0,242,255,0.1)]';

const CARD_DOT_GRID =
  'absolute inset-0 bg-[radial-gradient(circle_1px_at_center,rgba(26,58,82,0.9)_1px,transparent_1px)] bg-[length:18px_18px]';

const CARD_CORNER =
  'pointer-events-none absolute bg-cyan-400/70 shadow-[0_0_6px_rgba(0,242,255,0.45)]';

/**
 * IELTS bombard keeps the full deck visible behind the stage card.
 * Full FlipCard (framer-motion + dual faces + logos) × 150+ re-renders every
 * countdown tick and gets progressively heavier — use static backs instead.
 */
const DimmedCardWall = React.memo(function DimmedCardWall({
  unitData,
  isIelts,
  isWordVisible,
}: {
  unitData: RootGroup[];
  isIelts: boolean;
  isWordVisible?: (word: string) => boolean;
}) {
  return (
    <>
      {unitData.map((root, ri) => {
        const words = root.words
          .map((word, wi) => ({ word, wi }))
          .filter(({ word }) => !isWordVisible || isWordVisible(word.word));
        if (words.length === 0) return null;
        return (
        <div
          key={isIelts ? `ielts-dim-${ri}` : root.root || `root-dim-${ri}`}
          className="scroll-mt-32 overflow-visible md:scroll-mt-36"
          aria-hidden
        >
          <div className="mx-auto flex w-fit max-w-full flex-col gap-1.5 overflow-visible sm:gap-2">
            {!isIelts && root.root ? (
              <div className="flex items-center gap-2 opacity-40 sm:gap-3">
                <span className="font-display text-sm font-bold tracking-widest text-cyan-300/80 sm:text-base">
                  {root.root}
                </span>
              </div>
            ) : null}
            <div className="grid grid-cols-2 justify-items-center gap-x-6 gap-y-5 overflow-visible sm:grid-cols-3 sm:gap-x-7 sm:gap-y-6 md:grid-cols-4 md:gap-x-9 lg:gap-x-11">
              {words.map(({ wi }) => (
                <div
                  key={wi}
                  className={cn(CARD_WRAPPER, 'pointer-events-none opacity-55')}
                >
                  <div className={cn(CARD_BASE, 'h-full w-full')}>
                    <div className={CARD_DOT_GRID} />
                    <div className="relative z-10 flex h-full w-full items-center justify-center">
                      <img
                        src={brainLogoUrl}
                        alt=""
                        decoding="async"
                        loading="lazy"
                        className="h-[78%] w-[78%] object-contain opacity-80"
                        draggable={false}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        );
      })}
    </>
  );
});

/** Isolated HUD so 1Hz countdown ticks do not reconcile the whole card grid. */
const CountdownHud = React.memo(function CountdownHud({
  armId,
  initialSeconds,
  ticking,
  paused,
  onRemaining,
}: {
  armId: number;
  initialSeconds: number;
  ticking: boolean;
  paused: boolean;
  onRemaining: (n: number) => void;
}) {
  const [left, setLeft] = useState(initialSeconds);
  const onRemainingRef = useRef(onRemaining);
  onRemainingRef.current = onRemaining;

  useEffect(() => {
    setLeft(initialSeconds);
    onRemainingRef.current(initialSeconds);
  }, [armId, initialSeconds]);

  useEffect(() => {
    if (!ticking || paused || initialSeconds <= 0) return;
    const startedAt = Date.now();
    const base = initialSeconds;
    const id = window.setInterval(() => {
      const next = Math.max(0, base - Math.floor((Date.now() - startedAt) / 1000));
      setLeft(next);
      onRemainingRef.current(next);
      if (next <= 0) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [armId, initialSeconds, ticking, paused]);

  if (left <= 0) return null;

  const warning = ticking && !paused && left <= 10;
  const urgency = warning ? 11 - left : 0;

  return (
    <motion.span
      key={paused ? 'paused' : warning ? `warn-${left}` : 'cd'}
      initial={
        warning ? { opacity: 0.7, scale: 1.14 } : { opacity: 0, scale: 0.92 }
      }
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={
        warning
          ? { type: 'spring', stiffness: 520, damping: 22 }
          : { duration: 0.2 }
      }
      className={cn(
        'relative inline-flex h-11 w-full items-center justify-center rounded-xl border font-mono font-bold tabular-nums tracking-wide md:h-12',
        paused
          ? 'border-amber-400/40 bg-gradient-to-b from-amber-900/60 to-zinc-950/95 text-amber-100/90 text-lg shadow-[0_0_20px_-6px_rgba(251,191,36,0.35)] md:text-xl'
          : warning
            ? cn(
                'animate-countdown-warning-tick',
                'border-red-400/60 bg-gradient-to-b from-red-800/90 to-red-950/95 text-red-50',
                'shadow-[0_0_32px_-4px_rgba(248,113,113,0.65)]',
                urgency >= 7 && 'text-2xl md:text-3xl',
                urgency >= 4 && urgency < 7 && 'text-xl md:text-2xl',
                urgency < 4 && 'text-lg md:text-xl'
              )
            : cn(
                'border-cyan-400/50 bg-gradient-to-b from-cyan-800/70 to-cyan-950/95 text-cyan-50',
                'text-lg shadow-[0_0_28px_-6px_rgba(34,211,238,0.55)] md:text-xl'
              )
      )}
    >
      {warning && (
        <span
          className="pointer-events-none absolute inset-0 rounded-xl bg-red-500/20 animate-countdown-warning-glow"
          aria-hidden
        />
      )}
      <span className="relative">{left}s</span>
    </motion.span>
  );
});

function cardHighlightClass(highlighted: boolean, hovered?: boolean) {
  if (highlighted) {
    return 'border-cyan-400/60 shadow-[0_0_28px_rgba(0,242,255,0.38)]';
  }
  if (hovered) {
    return 'group-hover/card:border-cyan-400/50 group-hover/card:shadow-[0_0_24px_rgba(0,242,255,0.28)]';
  }
  return '';
}

function CardFrame({
  highlighted,
  showHover,
  children,
  className,
  style,
  fill,
  face = 'back',
}: {
  highlighted: boolean;
  showHover?: boolean;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  /** 翻转面：铺满容器，不再单独设 aspect */
  fill?: boolean;
  /** back 含角标与点阵；front 为渐变光晕面 */
  face?: 'back' | 'front';
}) {
  return (
    <div
      className={cn(
        face === 'front' ? CARD_FRONT_BASE : CARD_BASE,
        !fill && CARD_ASPECT,
        'transition-[border-color,box-shadow] duration-300',
        cardHighlightClass(highlighted, showHover),
        className
      )}
      style={style}
    >
      {face === 'back' ? (
        <>
          <div className={CARD_DOT_GRID} aria-hidden />
          <div className={cn(CARD_CORNER, 'left-3 top-3 h-3 w-px')} aria-hidden />
          <div className={cn(CARD_CORNER, 'left-3 top-3 h-px w-3')} aria-hidden />
          <div className={cn(CARD_CORNER, 'right-3 top-3 h-3 w-px')} aria-hidden />
          <div className={cn(CARD_CORNER, 'right-3 top-3 h-px w-3')} aria-hidden />
          <div className={cn(CARD_CORNER, 'bottom-3 left-3 h-3 w-px')} aria-hidden />
          <div className={cn(CARD_CORNER, 'bottom-3 left-3 h-px w-3')} aria-hidden />
          <div className={cn(CARD_CORNER, 'bottom-3 right-3 h-3 w-px')} aria-hidden />
          <div className={cn(CARD_CORNER, 'bottom-3 right-3 h-px w-3')} aria-hidden />
        </>
      ) : (
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_75%_40%_at_50%_0%,rgba(6,182,212,0.07),transparent_62%)]"
          aria-hidden
        />
      )}
      {children}
    </div>
  );
}

/* ── 常量 ── */
const FLIP_OPEN_MS = 480;
const FLIP_CLOSE_MS = 380;
const REVEAL_SECONDS = 30;
/** 卡片翻开后，延迟多久显示释义 */
const DEFINITION_REVEAL_MS = 20_000;
/** 答错后停留展示解释，再进入下一词 */
const WRONG_REVEAL_MS = 4_000;

/* ── 全量 word 索引（用于随机抽取） ── */
interface FlatCard {
  rootIdx: number;
  wordIdx: number;
  root: RootGroup;
  word: WordItem;
}

/* ── 工具 ── */
function cardKey(card: { rootIdx: number; wordIdx: number }) {
  return `${card.rootIdx}-${card.wordIdx}`;
}

const PRACTICE_MODE_STORAGE_KEY = 'etymonix-practice-mode';

function loadPracticeMode(): PracticeMode {
  try {
    const saved = localStorage.getItem(PRACTICE_MODE_STORAGE_KEY);
    if (saved === 'full') return 'full';
    if (saved === 'strike' || saved === 'sprint') return 'strike';
  } catch {
    /* ignore */
  }
  return 'full';
}

function filterStrikeCards(cards: FlatCard[], keys: Set<string>): FlatCard[] {
  if (keys.size === 0) return [];
  return cards.filter((card) => keys.has(studyWordKey(card.word.word)));
}

function persistPracticeMode(mode: PracticeMode) {
  try {
    localStorage.setItem(PRACTICE_MODE_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}

const BOMBARD_UI = {
  zh: {
    titleSuffix: '词根斩',
    titleSuffixIelts: '雅思核心',
    revealAll: '全开',
    restore: '还原',
    back: '← 返回',
    backShort: '←',
    start: '开始轰炸',
    startStrike: '开始直击',
    startWrong: '开始练习',
    stop: '停止轰炸',
    startShort: '开始',
    startStrikeShort: '直击',
    stopShort: '停止',
    starting: '启动中…',
    startingShort: '…',
    loading: '加载中...',
    loadingShort: '…',
    menuLabel: '菜单',
    settings: '设置',
    language: '切换语言',
    signOut: '退出登录',
    modeStrike: '要害',
    modeFull: '全量',
    modeStrikeTitle: '直击要害：按顺序练完本月错词',
    modeFullTitle: '全量练习：按顺序练完本单元全部词',
    modeFullCount: (n: number) => `全量 · ${n}`,
    modeSwitchHint: '练习中不可切换模式',
    modeBannerStrikeKicker: '直击模式',
    modeBannerFullKicker: '全量模式',
    modeBannerStrikeTitle: '直击要害',
    modeBannerFullTitle: '全量练习',
    modeBannerStrikeDetail: '按顺序练完本月错词',
    modeBannerFullDetail: '按顺序练完本单元全部词',
    strikeEmpty: '错题池已清空，已切回全量练习',
    modeBannerWrongKicker: '错题练习',
    modeBannerWrongTitle: '错题重练',
    modeBannerWrongDetail: '按原顺序练完本回合错词',
    wrongLoadFailed: '错题加载失败，请稍后重试',
    wrongEmpty: '这一轮没有错题',
    tipCorrect: '回答正确',
    tipWrong: '回答错误',
    tipTimeout: '超时未答',
    timeoutExplanation: '（超时未作答）',
    timeoutFeedback: '倒计时结束，未提交释义，记为错误。',
    pause: '暂停',
    resume: '继续',
    pauseShort: '暂停',
    resumeShort: '继续',
    editNote: '编辑我的理解',
    noteSaveFailed: '笔记保存失败，请稍后重试',
    tolerance: '容错',
    needLogin: '请先登录后再加载词库',
    loadFailed: '加载失败',
    loadFailedDetail: (msg: string) => `加载数据失败：${msg}`,
    unknownError: '未知错误',
    emptyUnit: (n: number) => `第${n}单元暂无单词数据`,
    emptyHint: '词库暂无数据，请稍后重试',
    noServerData: (n: number) => `第${n}单元在服务器词库中暂无数据`,
  },
  en: {
    titleSuffix: 'Root Kill',
    titleSuffixIelts: 'IELTS Core',
    revealAll: 'Reveal all',
    restore: 'Restore',
    back: '← Back',
    backShort: '←',
    start: 'Start Bombard',
    startStrike: 'Start Strike',
    startWrong: 'Start practice',
    stop: 'Stop Bombard',
    startShort: 'Start',
    startStrikeShort: 'Strike',
    stopShort: 'Stop',
    starting: 'Starting…',
    startingShort: '…',
    loading: 'Loading…',
    loadingShort: '…',
    menuLabel: 'Menu',
    settings: 'Settings',
    language: 'Language',
    signOut: 'Sign out',
    modeStrike: 'Strike',
    modeFull: 'Full',
    modeStrikeTitle: 'Strike: practice this month’s misses in order',
    modeFullTitle: 'Full: practice every word in order',
    modeFullCount: (n: number) => `Full · ${n}`,
    modeSwitchHint: 'Cannot switch mode while running',
    modeBannerStrikeKicker: 'STRIKE',
    modeBannerFullKicker: 'FULL RUN',
    modeBannerStrikeTitle: 'Strike',
    modeBannerFullTitle: 'Full',
    modeBannerStrikeDetail: 'Practice this month’s misses in order',
    modeBannerFullDetail: 'Practice every word in order',
    strikeEmpty: 'Miss pool is empty. Switched back to full practice.',
    modeBannerWrongKicker: 'WRONG WORDS',
    modeBannerWrongTitle: 'Retry',
    modeBannerWrongDetail: 'Practice this round’s misses in order',
    wrongLoadFailed: 'Could not load wrong words. Please try again.',
    wrongEmpty: 'No wrong words in this round',
    tipCorrect: 'Correct',
    tipWrong: 'Incorrect',
    tipTimeout: 'Timed out',
    timeoutExplanation: '(timed out — no answer)',
    timeoutFeedback: 'Time ran out with no answer — marked wrong.',
    pause: 'Pause',
    resume: 'Resume',
    pauseShort: 'Pause',
    resumeShort: 'Resume',
    editNote: 'Edit my understanding',
    noteSaveFailed: 'Could not save the note. Please try again.',
    tolerance: 'Allow',
    needLogin: 'Sign in to load this unit',
    loadFailed: 'Failed to load',
    loadFailedDetail: (msg: string) => `Failed to load: ${msg}`,
    unknownError: 'Unknown error',
    emptyUnit: (n: number) => `Unit ${n} has no words yet`,
    emptyHint: 'No vocabulary data yet. Please try again later.',
    noServerData: (n: number) => `Unit ${n} has no data on the server`,
  },
} as const;

const STOP_BTN_CLASSES =
  'border-amber-400/50 bg-gradient-to-b from-amber-900/75 to-amber-950/90 text-amber-50 shadow-[0_0_28px_-6px_rgba(251,191,36,0.45)] hover:from-amber-800/80 hover:to-amber-900/90';

/* ════════════════════════════════════════
   页面主体
   ════════════════════════════════════════ */
export function BombardPage({
  onBack,
  unitId,
  library = 'weixiaolv',
  wrongRoundId = null,
}: {
  onBack: () => void;
  unitId: number;
  library?: VocabLibrary;
  wrongRoundId?: string | null;
}) {
  const reduceMotion = useReducedMotion();
  const { openSettings } = useSettingsModal();
  const { lang, toggleLang } = useAppLanguage();
  const { getAccessToken } = useAuth();
  const ui = BOMBARD_UI[lang];
  const game = useGameSession();
  const isIelts = library === 'ielts';
  const isWrongPractice = !!wrongRoundId;
  const studyUnitId = isIelts ? 1000 + unitId : unitId;
  const titleSuffix = isIelts ? ui.titleSuffixIelts : ui.titleSuffix;
  const roundRef = useRef(0);
  const currentRef = useRef<FlatCard | null>(null);
  /** 本轮轰炸已抽过的卡，避免同轮重复词 */
  const usedCardKeysRef = useRef<Set<string>>(new Set());
  /** 本局目标轮数 / 模式（避免 nextRound 闭包读到旧值） */
  const maxRoundsRef = useRef(1);
  const practiceModeRef = useRef<PracticeMode>('full');
  const sessionCardsRef = useRef<FlatCard[]>([]);
  const strikeKeysRef = useRef<Set<string>>(new Set());
  const gameRef = useRef(game);
  gameRef.current = game;
  const runningRef = useRef(false);
  /** Filled after handleTimeoutMiss is defined — used by round timers. */
  const timeoutMissRef = useRef<() => void>(() => {});

  // 动态加载单元数据（标题来自 /api/units）
  const [unitData, setUnitData] = useState<RootGroup[]>([]);
  const [apiTitle, setApiTitle] = useState(
    lang === 'zh' ? `单元 ${unitId}` : `Unit ${unitId}`
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>(() =>
    wrongRoundId ? 'wrong' : loadPracticeMode()
  );
  const [modeBanner, setModeBanner] = useState<PracticeMode | null>(null);
  const modeBannerTimerRef = useRef<number | null>(null);
  const [strikeKeys, setStrikeKeys] = useState<Set<string>>(() => new Set());
  const [strikePoolReady, setStrikePoolReady] = useState(false);

  useEffect(() => {
    practiceModeRef.current = practiceMode;
  }, [practiceMode]);

  const getAccessTokenRef = useRef(getAccessToken);
  getAccessTokenRef.current = getAccessToken;

  /** 离开轰炸页：未完成回合直接丢弃（不入库历史）；判官对话常驻不清空 */
  useEffect(() => {
    return () => {
      const g = gameRef.current;
      const roundId = g.serverRoundId;
      const wasActive = g.active;
      g.stopSession();
      if (wasActive && roundId) {
        void (async () => {
          const token = await getAccessTokenRef.current();
          if (!token) return;
          await abandonStudyRound(token, roundId);
        })();
      }
    };
  }, []);

  const chapterTitle = isIelts ? apiTitle : null;
  const unitTitle = isWrongPractice
    ? lang === 'zh'
      ? `第${unitId}单元 · 错题练习`
      : `Unit ${unitId} · Wrong words`
    : isIelts
      ? `${lang === 'zh' ? '单元' : 'Unit'} ${unitId} · ${apiTitle}`
      : apiTitle || (lang === 'zh' ? `单元 ${unitId}` : `Unit ${unitId}`);

  useEffect(() => {
    preloadBrainLogo();
  }, []);

  /** 同一 loading 屏内文案依次切换：进入单元 → 加载词库 */
  const [loadCopyPhase, setLoadCopyPhase] = useState<'opening' | 'words'>('opening');
  const [wordNotes, setWordNotes] = useState<Record<string, string>>({});
  const [noteEditor, setNoteEditor] = useState<WordItem | null>(null);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const startedAt = performance.now();
    /** 至少撑过两段文案切换，避免本地词库过快闪一下 */
    const MIN_LOADING_MS = 780;
    const COPY_PHASE_MS = 420;

    setLoadCopyPhase('opening');
    const phaseTimer = window.setTimeout(() => {
      if (mounted) setLoadCopyPhase('words');
    }, COPY_PHASE_MS);

    const loadData = async () => {
      setLoading(true);
      setError(null);
      setStrikePoolReady(false);
      strikeKeysRef.current = new Set();
      setStrikeKeys(new Set());

      try {
        const token = await getAccessToken();
        if (!token) {
          if (mounted) {
            setUnitData([]);
            setApiTitle(lang === 'zh' ? `单元 ${unitId}` : `Unit ${unitId}`);
            setError(ui.needLogin);
          }
          return;
        }
        const payload = await loadUnitData(unitId, token, library, lang);
        if (!mounted) return;
        setApiTitle(payload.title);
        if (payload.roots.length === 0) {
          setUnitData([]);
          setError(isIelts ? ui.emptyUnit(unitId) : ui.noServerData(unitId));
          return;
        }
        if (wrongRoundId) {
          const answers = await fetchRoundAnswers(token, wrongRoundId);
          if (!mounted) return;
          if (!answers) {
            setUnitData([]);
            setError(ui.wrongLoadFailed);
            return;
          }
          const deck = buildWrongPracticeDeck(payload.roots, answers.items);
          setUnitData(deck);
          if (deck.length === 0) {
            setError(ui.wrongEmpty);
          }
          return;
        }
        setUnitData(payload.roots);
      } catch (err) {
        if (mounted) {
          setError(
            ui.loadFailedDetail(
              err instanceof Error ? err.message : ui.unknownError
            )
          );
        }
      } finally {
        const wait = Math.max(0, MIN_LOADING_MS - (performance.now() - startedAt));
        if (wait > 0) {
          await new Promise((r) => window.setTimeout(r, wait));
        }
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      mounted = false;
      window.clearTimeout(phaseTimer);
    };
  }, [unitId, getAccessToken, library, isIelts, lang, ui, wrongRoundId]);

  const applyWrongPool = useCallback(
    (words: string[]) => {
      const keys = new Set(
        words.map((word) => studyWordKey(word)).filter((key) => key.length > 0)
      );
      strikeKeysRef.current = keys;
      setStrikeKeys(keys);
      setStrikePoolReady(true);
      if (
        keys.size === 0 &&
        practiceModeRef.current === 'strike' &&
        !isWrongPractice
      ) {
        persistPracticeMode('full');
        setPracticeMode('full');
      }
    },
    [isWrongPractice]
  );

  const refreshStrikePool = useCallback(async () => {
    if (isWrongPractice) {
      applyWrongPool([]);
      return;
    }
    const token = await getAccessToken();
    if (!token) return;
    const dto = await fetchWrongPool(token, studyUnitId);
    if (!dto) return;
    applyWrongPool(dto.words);
  }, [applyWrongPool, getAccessToken, isWrongPractice, studyUnitId]);

  useEffect(() => {
    if (loading || error || isWrongPractice) return;
    void refreshStrikePool();
  }, [error, isWrongPractice, loading, refreshStrikePool]);

  useEffect(() => {
    let mounted = true;
    const loadNotes = async () => {
      const token = await getAccessToken();
      if (!token) {
        if (mounted) setWordNotes({});
        return;
      }
      const payload = await fetchWordNotes(token);
      if (!mounted) return;
      const next: Record<string, string> = {};
      for (const item of payload?.items ?? []) {
        const key = wordNoteKey(item.word);
        if (key && item.explanation.trim()) next[key] = item.explanation;
      }
      setWordNotes(next);
    };
    void loadNotes();
    return () => {
      mounted = false;
    };
  }, [getAccessToken, unitId, library]);

  const openNoteEditor = useCallback((item: WordItem) => {
    setNoteError(null);
    setNoteEditor(item);
  }, []);

  const closeNoteEditor = useCallback(() => {
    if (noteSaving) return;
    setNoteEditor(null);
    setNoteError(null);
  }, [noteSaving]);

  const handleSaveNote = useCallback(
    async (explanation: string) => {
      if (!noteEditor) return;
      setNoteSaving(true);
      setNoteError(null);
      try {
        const token = await getAccessToken();
        if (!token) {
          setNoteError(ui.noteSaveFailed);
          return;
        }
        const saved = await saveWordNote(token, noteEditor.word, explanation);
        if (!saved) {
          setNoteError(ui.noteSaveFailed);
          return;
        }
        const key = wordNoteKey(noteEditor.word);
        setWordNotes((prev) => {
          const next = { ...prev };
          if (saved.explanation.trim()) next[key] = saved.explanation;
          else delete next[key];
          return next;
        });
        setNoteEditor(null);
      } finally {
        setNoteSaving(false);
      }
    },
    [getAccessToken, noteEditor, ui.noteSaveFailed]
  );

  /* 翻转状态：rootIdx → wordIdx → true=正面 / false=背面 */
  const [flipped, setFlipped] = useState<Record<number, Record<number, boolean>>>({});
  /** 临时测试：一键全开 / 还原背面 */
  const [testRevealAll, setTestRevealAll] = useState(false);

  /* 轰炸循环 */
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [current, setCurrent] = useState<FlatCard | null>(null);
  /** HUD-only arm token — ticking lives in CountdownHud so 1Hz updates skip the grid. */
  const [countdownArm, setCountdownArm] = useState<{
    id: number;
    seconds: number;
  } | null>(null);
  const countdownRemainingRef = useRef(0);
  const syncCountdownRemaining = useCallback((n: number) => {
    countdownRemainingRef.current = n;
  }, []);
  const clearCountdownHud = useCallback(() => {
    countdownRemainingRef.current = 0;
    setCountdownArm(null);
  }, []);
  const [verdictTip, setVerdictTip] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  /** 当前词答错：立刻在牌面展示释义/判定说明 */
  const [revealMiss, setRevealMiss] = useState(false);
  const missHoldTimerRef = useRef<number | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sectionRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const wasJudgingRef = useRef(false);
  const pausedCountdownRef = useRef(0);
  const pausedRef = useRef(false);
  pausedRef.current = game.paused;
  const [activeCardTransform, setActiveCardTransform] = useState<
    ({ key: string } & CardFocusTransform) | null
  >(null);
  
  /* 性能优化：缓存 allCards */
  const allCards = useMemo(() => {
    return unitData.flatMap((root, ri) =>
      root.words.map((word, wi) => ({ rootIdx: ri, wordIdx: wi, root, word })),
    );
  }, [unitData]);

  const isStrikePreview = practiceMode === 'strike';
  const isPreviewWordVisible = useCallback(
    (word: string) =>
      !isStrikePreview || strikeKeys.has(studyWordKey(word)),
    [isStrikePreview, strikeKeys]
  );
  const strikeCount = useMemo(
    () => filterStrikeCards(allCards, strikeKeys).length,
    [allCards, strikeKeys]
  );
  const previewCount = isStrikePreview ? strikeCount : allCards.length;

  useEffect(() => {
    if (!strikePoolReady || loading || isWrongPractice) return;
    if (practiceMode !== 'strike' || strikeCount > 0) return;
    persistPracticeMode('full');
    setPracticeMode('full');
  }, [
    isWrongPractice,
    loading,
    practiceMode,
    strikeCount,
    strikePoolReady,
  ]);

  /* ── 清理超时（显示倒计时由 CountdownHud 自管） ── */
  const clearTimers = useCallback(() => {
    clearTimeout(timeoutRef.current);
  }, []);

  /** 从剩余秒数启动倒计时 + 超时未答 */
  const armCountdown = useCallback(
    (seconds: number) => {
      clearTimers();
      if (seconds <= 0) {
        clearCountdownHud();
        return;
      }
      countdownRemainingRef.current = seconds;
      setCountdownArm({ id: Date.now(), seconds });
      timeoutRef.current = setTimeout(() => {
        timeoutMissRef.current();
      }, seconds * 1000);
    },
    [clearCountdownHud, clearTimers]
  );

  /* ── 翻开一张卡 ── */
  const flipOpen = useCallback((card: FlatCard) => {
    setFlipped((prev) => ({
      ...prev,
      [card.rootIdx]: { ...prev[card.rootIdx], [card.wordIdx]: true },
    }));
  }, []);

  /* ── 翻回一张卡 ── */
  const toggleTestRevealAll = useCallback(() => {
    setTestRevealAll((prev) => {
      if (prev) setFlipped({});
      return !prev;
    });
  }, []);

  const flipClose = useCallback((card: FlatCard) => {
    setFlipped((prev) => ({
      ...prev,
      [card.rootIdx]: { ...prev[card.rootIdx], [card.wordIdx]: false },
    }));
  }, []);

  const settleAfterScroll = useCallback(
    () =>
      new Promise<void>((resolve) => {
        if (reduceMotion) {
          resolve();
          return;
        }
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setTimeout(resolve, 40);
          });
        });
      }),
    [reduceMotion]
  );

  /* ── 滚动到当前卡牌 ── */
  const scrollToCard = useCallback(
    (card: FlatCard) =>
      new Promise<void>((resolve) => {
        const el = cardRefs.current.get(cardRefKey(card.rootIdx, card.wordIdx));
        if (el) {
          // center：雅思大量背景卡时保证当前牌进入可视区（nearest 容易不滚）
          el.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'center',
            inline: 'center',
          });
          setTimeout(resolve, reduceMotion ? 60 : CARD_SCROLL_SETTLE_MS);
          return;
        }
        const section = sectionRefs.current[card.rootIdx];
        if (section) {
          section.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'center',
          });
          setTimeout(resolve, reduceMotion ? 60 : CARD_SCROLL_SETTLE_MS);
          return;
        }
        resolve();
      }),
    [reduceMotion]
  );

  /* ── 将当前卡牌动画移至可视区中央（避开底部判官面板） ── */
  const centerCardInView = useCallback(
    (card: FlatCard) =>
      new Promise<void>((resolve) => {
        const apply = () => {
          const key = cardRefKey(card.rootIdx, card.wordIdx);
          const el = cardRefs.current.get(key);
          if (!el) return false;
          const { x, y, scale } = computeCardFocusTransform(el);
          setActiveCardTransform({ key, x, y, scale });
          return true;
        };

        if (!apply()) {
          resolve();
          return;
        }
        if (reduceMotion) {
          resolve();
          return;
        }
        requestAnimationFrame(() => {
          apply();
          setTimeout(resolve, CARD_CENTER_MOVE_MS);
        });
      }),
    [reduceMotion]
  );

  /* ── 进入下一轮 ── */
  const nextRound = useCallback(
    async (prev: FlatCard | null) => {
      const sessionCards = sessionCardsRef.current;
      if (sessionCards.length === 0) return;

      if (prev) {
        setActiveCardTransform(null);
        flipClose(prev);
      }
      await new Promise<void>((r) => setTimeout(r, FLIP_CLOSE_MS + 80));

      const nextRoundNum = roundRef.current + 1;
      const sessionMaxRounds = maxRoundsRef.current;
      if (nextRoundNum > sessionMaxRounds) {
        clearTimers();
        setRunning(false);
        clearCountdownHud();
        setCurrent(null);
        setActiveCardTransform(null);
        setFlipped({});
        usedCardKeysRef.current.clear();
        const ended = game.completeSession();
        void (async () => {
          if (ended.serverRoundId) {
            const token = await getAccessToken();
            if (token) {
              await endStudyRound(
                token,
                ended.serverRoundId,
                ended.correct,
                ended.wrong
              );
            }
          }
          await refreshStrikePool();
        })();
        return;
      }

      try {
        const card = isSequentialPractice(practiceModeRef.current)
          ? sessionCards[nextRoundNum - 1]
          : undefined;
        if (!card) {
          clearTimers();
          setRunning(false);
          clearCountdownHud();
          setCurrent(null);
          setActiveCardTransform(null);
          setFlipped({});
          usedCardKeysRef.current.clear();
          const ended = game.completeSession();
          void (async () => {
            if (ended.serverRoundId) {
              const token = await getAccessToken();
              if (token) {
                await endStudyRound(
                  token,
                  ended.serverRoundId,
                  ended.correct,
                  ended.wrong
                );
              }
            }
            await refreshStrikePool();
          })();
          return;
        }
        usedCardKeysRef.current.add(cardKey(card));
        roundRef.current = nextRoundNum;
        setCurrent(card);

        game.beginRound(
          {
            word: card.word.word,
            definition: card.word.definition || '',
            root: isIelts ? '' : card.root.root,
            rootMeaning: isIelts ? '' : card.root.meaning,
            mode: isIelts ? 'words' : 'roots',
          },
          nextRoundNum
        );

        await new Promise<void>((r) => {
          requestAnimationFrame(() => requestAnimationFrame(() => r()));
        });

        // 雅思：中央固定舞台亮牌（不依赖网格 transform，避免被 overflow/判官面板裁掉）
        // 韦小绿：沿用网格内滚动 + 居中放大
        if (!isIelts) {
          await scrollToCard(card);
          await settleAfterScroll();
          await centerCardInView(card);
        } else {
          setActiveCardTransform(null);
        }
        flipOpen(card);

        if (pausedRef.current) {
          pausedCountdownRef.current = REVEAL_SECONDS;
          countdownRemainingRef.current = REVEAL_SECONDS;
          setCountdownArm({ id: Date.now(), seconds: REVEAL_SECONDS });
          clearTimers();
          return;
        }
        armCountdown(REVEAL_SECONDS);
      } catch (err) {
        console.error('Failed to pick card:', err);
      }
    },
    [
      armCountdown,
      centerCardInView,
      clearCountdownHud,
      clearTimers,
      flipClose,
      flipOpen,
      game,
      getAccessToken,
      isIelts,
      refreshStrikePool,
      scrollToCard,
      settleAfterScroll,
    ],
  );

  const showModeBanner = useCallback((mode: PracticeMode) => {
    setModeBanner(mode);
    if (modeBannerTimerRef.current !== null) {
      window.clearTimeout(modeBannerTimerRef.current);
    }
    modeBannerTimerRef.current = window.setTimeout(() => {
      setModeBanner(null);
      modeBannerTimerRef.current = null;
    }, 1850);
  }, []);

  useEffect(() => {
    return () => {
      if (modeBannerTimerRef.current !== null) {
        window.clearTimeout(modeBannerTimerRef.current);
      }
    };
  }, []);

  const togglePracticeMode = useCallback(() => {
    if (running || starting || isWrongPractice) return;
    if (strikeCount <= 0) return;
    const next: PracticeMode = practiceMode === 'strike' ? 'full' : 'strike';
    persistPracticeMode(next);
    setPracticeMode(next);
    showModeBanner(next);
  }, [
    isWrongPractice,
    practiceMode,
    running,
    showModeBanner,
    starting,
    strikeCount,
  ]);

  /* ── 开始轰炸（本单元） ── */
  const startBombard = useCallback(() => {
    if (starting) return;
    void (async () => {
      setStarting(true);
      try {
        // 若当前有翻开的牌（全开测试或个别正面），先统一翻回背面再开局
        const hadRevealed =
          testRevealAll ||
          Object.values(flipped).some((row) =>
            Object.values(row ?? {}).some(Boolean)
          );
        if (hadRevealed) {
          setTestRevealAll(false);
          setFlipped({});
          await new Promise<void>((r) =>
            setTimeout(r, reduceMotion ? 60 : FLIP_CLOSE_MS + 80)
          );
        }

        roundRef.current = 0;
        usedCardKeysRef.current.clear();
        const token = await getAccessToken();
        if (!isWrongPractice && token) {
          const pool = await fetchWrongPool(token, studyUnitId);
          if (pool) applyWrongPool(pool.words);
        }
        let mode: PracticeMode = isWrongPractice
          ? 'wrong'
          : practiceModeRef.current;
        if (mode === 'strike' && strikeKeysRef.current.size === 0) {
          mode = 'full';
          persistPracticeMode('full');
          setPracticeMode('full');
        }
        const sessionCards =
          mode === 'strike'
            ? filterStrikeCards(allCards, strikeKeysRef.current)
            : allCards;
        if (sessionCards.length === 0) {
          game.stopSession();
          setRunning(false);
          return;
        }
        sessionCardsRef.current = sessionCards;
        const sessionMaxRounds = Math.max(1, sessionCards.length);
        maxRoundsRef.current = sessionMaxRounds;
        // 错题练习不入库，避免短局被记成单元通过
        const server =
          token && !isWrongPractice
            ? await createStudyRound(token, studyUnitId, sessionMaxRounds, {
                mode: mode === 'strike' ? 'strike' : 'full',
              })
            : null;
        if (mode === 'strike' && token && !server) {
          game.stopSession();
          setRunning(false);
          return;
        }
        game.startSession({
          unitId: studyUnitId,
          serverRoundId: server?.id ?? null,
          library,
          maxRounds: sessionMaxRounds,
          practiceMode: mode,
        });
        setRunning(true);
        void nextRound(null);
      } catch (err) {
        console.error('Failed to start bombard:', err);
        game.stopSession();
        setRunning(false);
      } finally {
        setStarting(false);
      }
    })();
  }, [
    allCards,
    applyWrongPool,
    flipped,
    game,
    getAccessToken,
    isWrongPractice,
    library,
    nextRound,
    reduceMotion,
    starting,
    studyUnitId,
    testRevealAll,
  ]);

  /* ── 开始 / 停止 ── */
  const toggleRunning = useCallback(() => {
    if (starting) return;
    if (running) {
      clearTimers();
      setStarting(false);
      setRunning(false);
      setCurrent(null);
      setActiveCardTransform(null);
      clearCountdownHud();
      setFlipped({});
      roundRef.current = 0;
      usedCardKeysRef.current.clear();
      const roundId = game.serverRoundId;
      game.stopSession();
      // Empty start → delete; mid-stop with answers → end + score from server
      if (roundId) {
        void (async () => {
          const token = await getAccessToken();
          if (!token) return;
          await abandonStudyRound(token, roundId);
        })();
      }
      return;
    }
    startBombard();
  }, [
    clearCountdownHud,
    clearTimers,
    game,
    getAccessToken,
    running,
    startBombard,
    starting,
  ]);

  /* ── 暂停 / 继续（冻结倒计时与阅卷，不结束本局） ── */
  const togglePause = useCallback(() => {
    if (!running || starting || game.isJudging) return;
    if (!game.paused) {
      pausedCountdownRef.current =
        countdownRemainingRef.current > 0
          ? countdownRemainingRef.current
          : REVEAL_SECONDS;
      clearTimers();
      setCountdownArm({
        id: Date.now(),
        seconds: pausedCountdownRef.current,
      });
      game.setPaused(true);
      return;
    }
    game.setPaused(false);
    if (game.judgedThisRound) return;
    const remaining = pausedCountdownRef.current;
    if (remaining > 0) armCountdown(remaining);
  }, [armCountdown, clearTimers, game, running, starting]);

  /** 终局关闭：留在本单元词卡预览（不回单元列表） */
  const handleFinaleExitToCards = useCallback(() => {
    game.dismissFinale();
    clearTimers();
    setStarting(false);
    setRunning(false);
    setCurrent(null);
    setActiveCardTransform(null);
    clearCountdownHud();
    setFlipped({});
    roundRef.current = 0;
    usedCardKeysRef.current.clear();
  }, [clearCountdownHud, clearTimers, game]);

  /** 终局：本单元重新斩词 */
  const handleFinaleRestart = useCallback(() => {
    if (game.practiceMode === 'strike' && strikeKeysRef.current.size === 0) {
      handleFinaleExitToCards();
      return;
    }
    game.dismissFinale();
    clearTimers();
    setRunning(false);
    setCurrent(null);
    setActiveCardTransform(null);
    clearCountdownHud();
    setFlipped({});
    roundRef.current = 0;
    usedCardKeysRef.current.clear();
    startBombard();
  }, [clearCountdownHud, clearTimers, game, handleFinaleExitToCards, startBombard]);

  useEffect(() => {
    setPracticeMode(wrongRoundId ? 'wrong' : loadPracticeMode());
  }, [wrongRoundId]);

  /* 性能优化：缓存 allCards 长度 */
  const cardsCount = allCards.length;

  const autoStartedWrongRef = useRef<string | null>(null);
  useEffect(() => {
    if (!wrongRoundId || loading || error || cardsCount === 0) return;
    if (autoStartedWrongRef.current === wrongRoundId) return;
    if (running || starting) return;
    autoStartedWrongRef.current = wrongRoundId;
    showModeBanner('wrong');
    startBombard();
  }, [
    cardsCount,
    error,
    loading,
    running,
    showModeBanner,
    startBombard,
    starting,
    wrongRoundId,
  ]);

  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  runningRef.current = running;

  const clearMissHold = useCallback(() => {
    if (missHoldTimerRef.current != null) {
      window.clearTimeout(missHoldTimerRef.current);
      missHoldTimerRef.current = null;
    }
    setRevealMiss(false);
  }, []);

  const advanceAfterVerdict = useCallback(
    (verdict: '正确' | '错误') => {
      if (!runningRef.current) return;
      clearTimers();
      clearCountdownHud();
      if (verdict === '错误') {
        setRevealMiss(true);
        if (missHoldTimerRef.current != null) {
          window.clearTimeout(missHoldTimerRef.current);
        }
        missHoldTimerRef.current = window.setTimeout(() => {
          missHoldTimerRef.current = null;
          setRevealMiss(false);
          if (runningRef.current) void nextRound(currentRef.current);
        }, WRONG_REVEAL_MS);
        return;
      }
      void nextRound(currentRef.current);
    },
    [clearCountdownHud, clearTimers, nextRound]
  );

  useEffect(() => {
    game.registerAdvanceRound(advanceAfterVerdict);
    return () => game.unregisterAdvanceRound();
  }, [game, advanceAfterVerdict]);

  /** Countdown hit 0 with no answer → mark wrong, tip, then auto-advance. */
  const handleTimeoutMiss = useCallback(async () => {
    const g = gameRef.current;
    if (!runningRef.current || !g.canJudge || !g.currentCard) return;

    clearTimers();
    clearCountdownHud();

    const card = g.currentCard;
    const tipText = `${ui.tipTimeout} · ${card.word}`;
    setVerdictTip({ ok: false, text: tipText });
    window.setTimeout(() => setVerdictTip(null), 1300);

    const token = await getAccessToken();
    if (token && g.serverRoundId && g.unitId != null) {
      void recordAnswer(token, {
        roundId: g.serverRoundId,
        unitId: g.unitId,
        roundNo: g.round || 1,
        word: card.word,
        definition: card.definition,
        root: card.root || (card.mode === 'words' ? '—' : ''),
        rootMeaning: card.rootMeaning,
        userExplanation: ui.timeoutExplanation,
        verdict: '错误',
        feedback: ui.timeoutFeedback,
      });
    }

    await new Promise<void>((r) => setTimeout(r, 650));
    if (!gameRef.current.canJudge) return;
    gameRef.current.recordVerdict('错误', ui.timeoutFeedback);
  }, [clearCountdownHud, clearTimers, getAccessToken, ui]);

  timeoutMissRef.current = () => {
    void handleTimeoutMiss();
  };

  /** 阅卷中暂停倒计时；阅卷失败且仍可提交时恢复剩余时间（用户手动暂停时不恢复） */
  useEffect(() => {
    if (!running) {
      wasJudgingRef.current = game.isJudging;
      return;
    }

    if (game.isJudging && !wasJudgingRef.current) {
      pausedCountdownRef.current = countdownRemainingRef.current;
      clearTimers();
    } else if (!game.isJudging && wasJudgingRef.current) {
      if (
        game.canJudge &&
        !game.paused &&
        pausedCountdownRef.current > 0
      ) {
        armCountdown(pausedCountdownRef.current);
      }
    }

    wasJudgingRef.current = game.isJudging;
  }, [
    armCountdown,
    clearTimers,
    game.canJudge,
    game.isJudging,
    game.paused,
    running,
  ]);

  /* ── 卸载清理 ── */
  useEffect(() => clearTimers, [clearTimers]);

  /* ── running 变化时取消正在进行的循环 ── */
  useEffect(() => {
    if (!running) {
      clearTimers();
      clearCountdownHud();
      clearMissHold();
    }
  }, [clearCountdownHud, clearMissHold, clearTimers, running]);

  useEffect(() => () => clearMissHold(), [clearMissHold]);

  const showIeltsStage = isIelts && running && !!current;
  const showFocusBackdrop =
    running && !!current && (!!activeCardTransform || showIeltsStage);

  /* 雅思左侧牌区：按顶栏与右侧判官之间的安全区缩放 */
  const [ieltsStageBox, setIeltsStageBox] = useState({
    top: 72,
    bottom: 16,
    right: 360,
    scale: 1.2,
  });
  useLayoutEffect(() => {
    if (!showIeltsStage) return;
    const update = () => {
      const { safeTop, safeBottom, safeLeft, safeRight, vw, vh } = getFocusSafeArea();
      const pad = 12;
      const availH = Math.max(140, safeBottom - safeTop - pad * 2);
      const availW = Math.max(120, safeRight - safeLeft - pad * 2);
      // 与 CARD_WRAPPER lg 基准接近：11.25rem × 2/3 高
      const baseW = 180;
      const baseH = 270;
      const scale = Math.min(availW / baseW, availH / baseH, 1.55);
      setIeltsStageBox({
        top: safeTop,
        bottom: Math.max(0, vh - safeBottom),
        right: Math.max(0, vw - safeRight),
        scale: Math.max(0.85, scale),
      });
    };
    update();
    const t = window.setTimeout(update, 80);
    window.addEventListener('resize', update);
    const chatEl = document.getElementById('judge-chat-panel');
    const ro =
      chatEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(update)
        : null;
    if (chatEl && ro) ro.observe(chatEl);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', update);
      ro?.disconnect();
    };
  }, [showIeltsStage, current]);

  const sidebarBtnClass =
    'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div className="relative flex min-h-screen flex-col bg-[#020508] text-zinc-100">
      <BombardBackdrop calm={running} />
      <FinaleOverlay
        onRestart={handleFinaleRestart}
        onExitToUnits={handleFinaleExitToCards}
      />

      <AnimatePresence>
        {modeBanner ? (
          <PracticeModeBanner
            key={modeBanner}
            mode={modeBanner}
            kicker={
              modeBanner === 'wrong'
                ? ui.modeBannerWrongKicker
                : modeBanner === 'full'
                  ? ui.modeBannerFullKicker
                  : ui.modeBannerStrikeKicker
            }
            title={
              modeBanner === 'wrong'
                ? ui.modeBannerWrongTitle
                : modeBanner === 'full'
                  ? ui.modeBannerFullTitle
                  : ui.modeBannerStrikeTitle
            }
            detail={
              modeBanner === 'wrong'
                ? ui.modeBannerWrongDetail
                : modeBanner === 'full'
                  ? ui.modeBannerFullDetail
                  : ui.modeBannerStrikeDetail
            }
            reduceMotion={!!reduceMotion}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {verdictTip && (
          <motion.div
            key={verdictTip.text}
            className="pointer-events-none fixed left-1/2 top-20 z-[80] -translate-x-1/2"
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
          >
            <div
              className={cn(
                'flex items-center gap-2 rounded-xl border px-5 py-3 text-base font-semibold shadow-lg backdrop-blur-md',
                verdictTip.ok
                  ? 'border-emerald-400/55 bg-emerald-950/90 text-emerald-300 shadow-emerald-500/25'
                  : 'border-rose-400/55 bg-rose-950/90 text-rose-300 shadow-rose-500/25'
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'inline-flex h-4 w-4 items-center justify-center rounded-full text-zinc-950',
                  verdictTip.ok
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                    : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.65)]'
                )}
              >
                {verdictTip.ok ? (
                  <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="currentColor">
                    <path d="M6.35 12.15 2.55 8.35l1.2-1.2 2.6 2.6 5.9-5.9 1.2 1.2z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="currentColor">
                    <path d="M4.05 3.1 8 7.05 11.95 3.1l.95.95L8.95 8l3.95 3.95-.95.95L8 8.95 4.05 12.9l-.95-.95L7.05 8 3.1 4.05z" />
                  </svg>
                )}
              </span>
              <span>{verdictTip.text}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <header
        className={cn(
          'relative sticky top-0 z-50 flex w-full min-h-[3rem] shrink-0 items-center border-b border-white/[0.08] bg-zinc-950/90 py-1.5 backdrop-blur-xl md:min-h-[3.5rem] md:py-2',
          APP_HEADER_INSET
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 md:gap-3">
          <TiltLogo
            src={logoUrl}
            alt="Isshin Etymonix AI"
            className="h-12 w-12 md:h-14 md:w-14"
            maxTilt={16}
          />
          <h1 className="min-w-0 truncate font-display text-sm font-semibold tracking-tight text-white md:text-lg">
            {titleSuffix} · {unitTitle}
          </h1>
        </div>

        <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2.5 md:gap-3">
          <div
            className={cn(
              'relative flex h-11 shrink-0 items-center justify-center overflow-visible transition-[width] duration-200 md:h-12',
              running && countdownArm
                ? 'w-[4.75rem] md:w-[5.25rem]'
                : 'w-0 overflow-hidden'
            )}
            aria-hidden={!running}
          >
            <AnimatePresence mode="wait">
              {running && countdownArm ? (
                <CountdownHud
                  key={countdownArm.id}
                  armId={countdownArm.id}
                  initialSeconds={countdownArm.seconds}
                  ticking={!game.paused && !game.isJudging}
                  paused={game.paused || game.isJudging}
                  onRemaining={syncCountdownRemaining}
                />
              ) : null}
            </AnimatePresence>
          </div>
          <button
            type="button"
            onClick={toggleRunning}
            disabled={loading || starting || (!running && previewCount === 0)}
            aria-busy={starting || undefined}
            className={cn(
              'pointer-events-auto inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5',
              'text-sm font-semibold tracking-wide transition-all md:h-12 md:min-w-[7.5rem] md:gap-2 md:px-6 md:text-base',
              running
                ? STOP_BTN_CLASSES
                : practiceMode === 'strike'
                  ? starting
                    ? 'border-cyan-300/45 bg-gradient-to-b from-cyan-700/60 to-cyan-950/85 text-cyan-50 shadow-[0_0_22px_-6px_rgba(34,211,238,0.4)]'
                    : 'border-cyan-300/60 bg-gradient-to-b from-cyan-600/80 to-cyan-950/95 text-cyan-50 shadow-[0_0_28px_-6px_rgba(34,211,238,0.55)] hover:from-cyan-500/80 hover:to-cyan-900/90'
                  : starting
                    ? 'border-emerald-400/40 bg-gradient-to-b from-emerald-800/55 to-emerald-950/80 text-emerald-100/90 shadow-[0_0_22px_-6px_rgba(52,211,153,0.35)]'
                    : 'border-emerald-400/50 bg-gradient-to-b from-emerald-800/70 to-emerald-950/90 text-emerald-50 shadow-[0_0_28px_-6px_rgba(52,211,153,0.5)] hover:from-emerald-700/75 hover:to-emerald-900/90',
              !running && 'min-w-[6rem] md:min-w-[9.5rem]',
              running && 'min-w-[5.5rem] md:min-w-[7.5rem]',
              (loading || (!running && previewCount === 0)) &&
                'cursor-not-allowed opacity-50',
              starting && 'cursor-wait'
            )}
          >
            {starting ? (
              <AppSpinner className="h-3.5 w-3.5 md:h-4 md:w-4" />
            ) : (
              <FontAwesomeIcon
                icon={running ? faStop : practiceMode === 'strike' ? faBolt : faPlay}
                className="h-3.5 w-3.5 md:h-4 md:w-4"
              />
            )}
            <span className="hidden sm:inline">
              {starting
                ? ui.starting
                : running
                  ? ui.stop
                  : isWrongPractice
                    ? ui.startWrong
                    : practiceMode === 'strike'
                      ? ui.startStrike
                      : ui.start}
            </span>
            <span className="inline sm:hidden">
              {starting
                ? ui.startingShort
                : running
                  ? ui.stopShort
                  : practiceMode === 'strike'
                    ? ui.startStrikeShort
                    : ui.startShort}
            </span>
          </button>
          {running ? (
            <button
              type="button"
              onClick={togglePause}
              disabled={starting || game.isJudging}
              aria-pressed={game.paused}
              className={cn(
                'pointer-events-auto inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5',
                'text-sm font-semibold tracking-wide transition-all md:h-12 md:gap-2 md:px-5 md:text-base',
                game.paused
                  ? 'border-emerald-400/50 bg-gradient-to-b from-emerald-800/70 to-emerald-950/90 text-emerald-50 shadow-[0_0_28px_-6px_rgba(52,211,153,0.45)] hover:from-emerald-700/75 hover:to-emerald-900/90'
                  : 'border-sky-400/45 bg-gradient-to-b from-sky-900/75 to-slate-950/90 text-sky-50 shadow-[0_0_28px_-6px_rgba(56,189,248,0.4)] hover:from-sky-800/80 hover:to-slate-900/90',
                (starting || game.isJudging) && 'cursor-not-allowed opacity-50'
              )}
            >
              <FontAwesomeIcon
                icon={game.paused ? faPlay : faPause}
                className="h-3.5 w-3.5 md:h-4 md:w-4"
              />
              <span className="hidden sm:inline">
                {game.paused ? ui.resume : ui.pause}
              </span>
              <span className="inline sm:hidden">
                {game.paused ? ui.resumeShort : ui.pauseShort}
              </span>
            </button>
          ) : null}
        </div>

        <div className="pointer-events-none flex min-w-0 flex-1 items-center justify-end gap-1.5 pl-2 md:gap-2">
          {game.active && game.practiceMode === 'full' ? (
            <span
              className={cn(
                'inline-flex h-11 min-w-[4.25rem] flex-col items-center justify-center rounded-xl border px-2.5 font-semibold tabular-nums tracking-wide md:h-12 md:min-w-[4.75rem] md:px-3',
                game.wrong > fullWrongTolerance(game.maxRounds)
                  ? 'border-rose-400/70 bg-gradient-to-b from-rose-700/80 to-rose-950/95 text-rose-50 shadow-[0_0_24px_-4px_rgba(251,113,133,0.7)]'
                  : 'border-amber-300/70 bg-gradient-to-b from-amber-500/80 to-amber-950/95 text-amber-50 shadow-[0_0_26px_-4px_rgba(251,191,36,0.75)]'
              )}
              aria-label={`${ui.tolerance} ${fullWrongTolerance(game.maxRounds)}`}
            >
              <span
                className={cn(
                  'text-[9px] font-medium uppercase leading-none md:text-[10px]',
                  game.wrong > fullWrongTolerance(game.maxRounds)
                    ? 'text-rose-100/80'
                    : 'text-amber-100/85'
                )}
              >
                {ui.tolerance}
              </span>
              <span className="mt-0.5 text-sm font-bold leading-none md:text-base">
                {fullWrongTolerance(game.maxRounds)}
              </span>
            </span>
          ) : null}
          {game.active ? <Scoreboard /> : null}
        </div>

        {game.active && game.maxRounds > 0 ? (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-white/[0.06]"
            role="progressbar"
            aria-valuenow={game.round}
            aria-valuemin={0}
            aria-valuemax={game.maxRounds}
            aria-label={`${game.round} / ${game.maxRounds}`}
          >
            <div
              className="h-full bg-gradient-to-r from-cyan-500/80 to-cyan-300/90 shadow-[0_0_8px_rgba(34,211,238,0.45)] transition-[width] duration-300 ease-out"
              style={{
                width: `${Math.min(100, (game.round / game.maxRounds) * 100)}%`,
              }}
            />
          </div>
        ) : null}
      </header>

      <div className="relative flex min-h-0 min-w-0 flex-1">
        <aside
          className={cn(
            'sticky top-[3.75rem] z-30 flex h-[calc(100dvh-3.75rem)] w-14 shrink-0 flex-col items-center border-r border-white/[0.08] bg-zinc-950/40 py-4 backdrop-blur-md md:top-[4.5rem] md:h-[calc(100dvh-4.5rem)] md:w-16',
            showFocusBackdrop && 'z-20'
          )}
          aria-label="toolbar"
        >
          {!running ? (
            <>
              <button
                type="button"
                onClick={() => {
                  // 与 Stop 一致：未完成则 abandon，再返回
                  if (running || game.active) {
                    clearTimers();
                    setStarting(false);
                    setRunning(false);
                    setCurrent(null);
                    setActiveCardTransform(null);
                    clearCountdownHud();
                    setFlipped({});
                    roundRef.current = 0;
                    usedCardKeysRef.current.clear();
                    const roundId = game.serverRoundId;
                    game.stopSession();
                    if (roundId) {
                      void (async () => {
                        const token = await getAccessToken();
                        if (token) await abandonStudyRound(token, roundId);
                      })();
                    }
                  }
                  onBack();
                }}
                title={ui.back}
                aria-label={ui.back}
                className={sidebarBtnClass}
              >
                <FontAwesomeIcon icon={faArrowLeft} className="h-4 w-4" />
              </button>

              <div className="mt-auto flex flex-col items-center gap-3 pb-2 md:pb-4">
              {!isWrongPractice && strikePoolReady && strikeCount > 0 ? (
              <motion.button
                type="button"
                onClick={togglePracticeMode}
                disabled={starting || loading || cardsCount === 0}
                title={
                  starting
                    ? ui.modeSwitchHint
                    : practiceMode === 'full'
                      ? `${ui.modeFullTitle}（${cardsCount}）`
                      : `${ui.modeStrikeTitle}（${strikeCount}）`
                }
                aria-label={
                  practiceMode === 'full'
                    ? `${ui.modeFullTitle}（${cardsCount}）`
                    : `${ui.modeStrikeTitle}（${strikeCount}）`
                }
                aria-pressed={practiceMode === 'full'}
                whileTap={
                  starting || loading || cardsCount === 0
                    ? undefined
                    : { scale: 0.92 }
                }
                className={cn(
                  'relative inline-flex h-9 w-9 flex-col items-center justify-center gap-px overflow-hidden rounded-lg border text-[8px] font-semibold leading-none tabular-nums transition-colors',
                  practiceMode === 'full'
                    ? 'border-violet-400/45 bg-violet-950/50 text-violet-200 shadow-[0_0_14px_rgba(167,139,250,0.2)] hover:border-violet-400/60 hover:bg-violet-900/45 hover:text-violet-100'
                    : 'border-cyan-400/35 bg-cyan-950/40 text-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.16)] hover:border-cyan-400/50 hover:bg-cyan-900/40 hover:text-cyan-100',
                  (starting || loading || cardsCount === 0) &&
                    'cursor-not-allowed opacity-50'
                )}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={practiceMode}
                    initial={
                      reduceMotion
                        ? { opacity: 0 }
                        : {
                            opacity: 0,
                            y: 6,
                            scale: 0.86,
                            filter: 'blur(3px)',
                          }
                    }
                    animate={{
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      filter: 'blur(0px)',
                    }}
                    exit={
                      reduceMotion
                        ? { opacity: 0 }
                        : {
                            opacity: 0,
                            y: -6,
                            scale: 0.86,
                            filter: 'blur(3px)',
                          }
                    }
                    transition={{
                      duration: 0.2,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="inline-flex flex-col items-center gap-px"
                  >
                    <FontAwesomeIcon
                      icon={practiceMode === 'full' ? faListOl : faBolt}
                      className="h-3 w-3"
                    />
                    <span>
                      {practiceMode === 'full' ? cardsCount : strikeCount}
                    </span>
                  </motion.span>
                </AnimatePresence>
              </motion.button>
              ) : null}
              <button
                type="button"
                onClick={toggleTestRevealAll}
                disabled={loading || previewCount === 0}
                title={
                  testRevealAll
                    ? '恢复所有卡片为背面'
                    : '临时测试：翻开全部单词牌'
                }
                aria-label={testRevealAll ? ui.restore : ui.revealAll}
                className={cn(
                  sidebarBtnClass,
                  testRevealAll &&
                    'border-amber-500/40 bg-amber-950/50 text-amber-300 hover:border-amber-500/50 hover:bg-amber-900/40 hover:text-amber-200'
                )}
              >
                <FontAwesomeIcon
                  icon={testRevealAll ? faEyeSlash : faEye}
                  className="h-4 w-4"
                />
              </button>
              <StatsButton />
              <StudyLogButton />
              <SettingsButton onClick={openSettings} />
              <button
                type="button"
                onClick={toggleLang}
                title={lang === 'zh' ? 'Switch to English' : '切换到中文'}
                aria-label={
                  lang === 'zh' ? 'Switch to English (EN)' : '切换到中文 (中)'
                }
                className={sidebarBtnClass}
              >
                <FontAwesomeIcon icon={faGlobe} className="h-4 w-4 text-cyan-400" />
              </button>
              <UserMenu menuPlacement="right-end" />
              </div>
            </>
          ) : null}
        </aside>

        <main
          className={cn(
            'relative flex min-h-0 min-w-0 flex-1 flex-col px-3 py-4 pb-8 sm:px-4 sm:py-6 sm:pb-10 md:px-6 md:py-8 md:pb-12',
            // 轰炸聚焦时勿 overflow 裁切放大牌；浏览时允许滚动
            running ? 'overflow-visible' : 'overflow-y-auto',
            // 右侧留给判官面板
            running && 'pr-[min(42vw,460px)] sm:pr-[min(40vw,460px)]',
            showFocusBackdrop ? 'z-[45]' : 'z-10'
          )}
        >
          <div
            className={cn(
              'relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 sm:gap-8 md:gap-10',
              (loading || error || cardsCount === 0) && 'min-h-0'
            )}
          >
        <AnimatePresence>
          {showFocusBackdrop && (
            <motion.div
              key="card-focus-backdrop"
              className="pointer-events-none fixed bottom-0 left-0 z-[40] bg-zinc-950/70 top-[3.75rem] md:top-[4.5rem]"
              style={{
                right: showIeltsStage
                  ? ieltsStageBox.right
                  : undefined,
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              aria-hidden
            />
          )}
        </AnimatePresence>

        {/* 雅思轰炸：固定中央舞台（按安全区缩放，背景网格仍在下层） */}
        <AnimatePresence>
          {showIeltsStage && current && (
            <motion.div
              key={`ielts-stage-${cardKey(current)}`}
              className="pointer-events-none fixed left-0 z-[45] flex items-center justify-center overflow-hidden px-4"
              style={{
                top: ieltsStageBox.top,
                bottom: ieltsStageBox.bottom,
                right: ieltsStageBox.right,
              }}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 6 }}
              transition={{ type: 'spring', stiffness: 340, damping: 26 }}
            >
              <div
                className="pointer-events-auto origin-center will-change-transform"
                style={{ transform: `scale(${ieltsStageBox.scale})` }}
              >
                <FlipCard
                  word={current.word}
                  flipped
                  highlighted
                  reduceMotion={!!reduceMotion}
                  immediateDefinition={revealMiss}
                  userNote={
                    revealMiss
                      ? (wordNotes[wordNoteKey(current.word.word)] ?? '')
                      : ''
                  }
                  editLabel={ui.editNote}
                  canEditNote={false}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* 加载状态：单屏，文案依次「进入 → 加载」 */}
        {loading && (
          <UnitsGridLoading
            className="min-h-0 flex-1"
            title={
              loadCopyPhase === 'opening'
                ? lang === 'zh'
                  ? '进入单元'
                  : 'Opening unit'
                : lang === 'zh'
                  ? isIelts
                    ? '加载词库'
                    : '同步词根'
                  : isIelts
                    ? 'Loading words'
                    : 'Syncing roots'
            }
            hint={
              loadCopyPhase === 'opening'
                ? lang === 'zh'
                  ? `正在打开 ${chapterTitle ?? unitTitle}…`
                  : `Opening ${chapterTitle ?? unitTitle}…`
                : lang === 'zh'
                  ? `正在加载 ${unitTitle}…`
                  : `Loading ${unitTitle}…`
            }
          />
        )}

        {/* 错误状态 */}
        {error && (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
            <div className="flex max-w-md flex-col items-center gap-4 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10">
                <span className="text-3xl">⚠️</span>
              </div>
              <h3 className="text-lg font-semibold text-red-400">{ui.loadFailed}</h3>
              <p className="text-sm text-zinc-400">{error}</p>
            </div>
          </div>
        )}

        {/* 空数据状态 */}
        {!loading && !error && cardsCount === 0 && (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <p className="text-zinc-400">{ui.emptyUnit(unitId)}</p>
              <p className="text-sm text-zinc-500">{ui.emptyHint}</p>
            </div>
          </div>
        )}

        {/* 词根 / 单词卡牌列表（轰炸时保留背景卡，当前牌翻开并居中放大） */}
        {!loading && !error && cardsCount > 0 && (
          showIeltsStage ? (
            // Full FlipCard wall × 150+ during IELTS bombard is the main jank source.
            <DimmedCardWall
              unitData={unitData}
              isIelts
              isWordVisible={isPreviewWordVisible}
            />
          ) : (
          unitData.map((root, ri) => {
            const visibleWords = root.words
              .map((word, wi) => ({ word, wi }))
              .filter(({ word }) => isPreviewWordVisible(word.word));
            if (visibleWords.length === 0) return null;
            return (
            <div
              key={isIelts ? `ielts-${ri}` : root.root || `root-${ri}`}
              ref={(el) => {
                sectionRefs.current[ri] = el;
              }}
              className="scroll-mt-32 overflow-visible md:scroll-mt-36"
            >
              <div className="mx-auto flex w-fit max-w-full flex-col gap-1.5 overflow-visible sm:gap-2">
              {!isIelts && root.root ? (
              <div className="group relative flex items-center gap-2 sm:gap-3">
                <span className="relative flex items-center">
                  <span className="absolute -inset-1.5 rounded-md bg-gradient-to-r from-cyan-500/20 to-violet-500/20 blur-sm transition-opacity opacity-50 group-hover:opacity-100" />
                  <span className="relative font-display text-sm font-bold tracking-widest bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent drop-shadow-[0_0_10px_rgba(6,182,212,0.4)] sm:text-base">
                    {root.root}
                  </span>
                </span>
                <div className="h-4 w-px bg-gradient-to-b from-transparent via-cyan-500/50 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                <span className="text-xs text-zinc-500 opacity-100 transition-opacity sm:text-sm sm:opacity-0 sm:group-hover:opacity-100">
                  {root.meaning}
                </span>
              </div>
              ) : null}

              <div className="grid grid-cols-2 justify-items-center gap-x-6 gap-y-5 overflow-visible sm:grid-cols-3 sm:gap-x-7 sm:gap-y-6 md:grid-cols-4 md:gap-x-9 lg:gap-x-11">
                {visibleWords.map(({ word, wi }) => {
                  const isFlipped = testRevealAll || !!flipped[ri]?.[wi];
                  const isCurrent =
                    current?.rootIdx === ri && current?.wordIdx === wi;
                  const key = cardRefKey(ri, wi);
                  const focusOffset =
                    isCurrent && activeCardTransform?.key === key
                      ? {
                          x: activeCardTransform.x,
                          y: activeCardTransform.y,
                          scale: activeCardTransform.scale,
                        }
                      : undefined;

                  return (
                    <FlipCard
                      key={wi}
                      ref={(el) => {
                        if (el) cardRefs.current.set(key, el);
                        else cardRefs.current.delete(key);
                      }}
                      word={word}
                      flipped={isFlipped}
                      highlighted={isCurrent}
                      focusOffset={isIelts ? undefined : focusOffset}
                      reduceMotion={!!reduceMotion}
                      immediateDefinition={testRevealAll || (revealMiss && isCurrent)}
                      dimmed={running && !!current && !isCurrent}
                      userNote={
                        running
                          ? revealMiss && isCurrent
                            ? (wordNotes[wordNoteKey(word.word)] ?? '')
                            : ''
                          : (wordNotes[wordNoteKey(word.word)] ?? '')
                      }
                      editLabel={ui.editNote}
                      canEditNote={isFlipped && !running}
                      onEditNote={openNoteEditor}
                    />
                  );
                })}
              </div>
              </div>
            </div>
            );
          })
          )
        )}
          </div>
        </main>
      </div>
      <WordNoteModal
        open={!!noteEditor}
        word={noteEditor?.word ?? ''}
        definition={noteEditor?.definition ?? ''}
        initialExplanation={
          noteEditor ? (wordNotes[wordNoteKey(noteEditor.word)] ?? '') : ''
        }
        saving={noteSaving}
        error={noteError}
        onClose={closeNoteEditor}
        onSave={(explanation) => {
          void handleSaveNote(explanation);
        }}
      />
    </div>
  );
}

/* ════════════════════════════════════════
   翻转卡牌
   ════════════════════════════════════════ */

interface FlipCardProps {
  word: WordItem;
  flipped: boolean;
  highlighted: boolean;
  focusOffset?: { x: number; y: number; scale: number };
  reduceMotion: boolean;
  /** 全开测试或答错时立即显示词库释义，不等待 20s */
  immediateDefinition?: boolean;
  /** 轰炸中非当前牌：压暗作背景 */
  dimmed?: boolean;
  userNote?: string;
  editLabel?: string;
  canEditNote?: boolean;
  onEditNote?: (word: WordItem) => void;
}

const FlipCard = React.memo(
  React.forwardRef<HTMLDivElement, FlipCardProps>(function FlipCard(
    {
      word,
      flipped,
      highlighted,
      focusOffset,
      reduceMotion,
      immediateDefinition = false,
      dimmed = false,
      userNote = '',
      editLabel = '',
      canEditNote = false,
      onEditNote,
    },
    ref
  ) {
  const openMs = reduceMotion ? 0 : FLIP_OPEN_MS;
  const closeMs = reduceMotion ? 0 : FLIP_CLOSE_MS;
  const { lang } = useAppLanguage();
  const copyLabel = lang === 'zh' ? '点击复制' : 'Click to copy';
  const copiedLabel = lang === 'zh' ? '已复制' : 'Copied';

  /* 翻开 20s 后才显示释义 */
  const [showDef, setShowDef] = useState(false);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current != null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const handleCopyWord = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const ok = await copyTextToClipboard(word.word);
    if (!ok) return;
    setCopied(true);
    if (copiedTimerRef.current != null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copiedTimerRef.current = null;
    }, 1600);
  };
  
  useEffect(() => {
    if (!flipped) {
      setShowDef(false);
      return;
    }
    if (immediateDefinition) {
      setShowDef(true);
      return;
    }
    const timer = setTimeout(() => setShowDef(true), DEFINITION_REVEAL_MS);
    return () => clearTimeout(timer);
  }, [flipped, immediateDefinition]);
  
  // 性能优化：缓存样式
  const hoverScale = reduceMotion ? 1 : 1.02;

  const isFocused = !!focusOffset;
  const centerTransition = reduceMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 280, damping: 30 };

  return (
    <motion.div
      ref={ref}
      className={cn(
        'perspective-[800px] cursor-pointer group/card transition-opacity duration-300',
        CARD_WRAPPER,
        isFocused ? 'z-[45]' : flipped ? 'z-20' : 'z-0',
        dimmed && !isFocused && 'opacity-70'
      )}
      style={{ perspective: '800px', transformOrigin: 'center center' }}
      animate={{
        x: focusOffset?.x ?? 0,
        y: focusOffset?.y ?? 0,
        scale: focusOffset?.scale ?? 1,
      }}
      transition={centerTransition}
      whileHover={isFocused || dimmed ? undefined : { scale: hoverScale }}
    >
      {/* 注意：preserve-3d 节点不能加 overflow:hidden，否则 3D 翻面会被拍扁失效 */}
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{
          duration: (flipped ? openMs : closeMs) / 1000,
          ease: [0.4, 0, 0.2, 1],
        }}
      >
        {/* 背面 */}
        <div
          className={cn(
            'absolute inset-0 overflow-hidden rounded-xl [backface-visibility:hidden] [transform:rotateY(0deg)_translateZ(1px)]',
            flipped && 'pointer-events-none'
          )}
          style={{ WebkitBackfaceVisibility: 'hidden' }}
        >
          <CardFrame
            face="back"
            highlighted={highlighted}
            showHover={!isFocused}
            fill
            className="h-full w-full"
          >
            <div className="relative z-10 flex h-full w-full items-center justify-center">
              <img
                src={brainLogoUrl}
                alt=""
                decoding="async"
                className="h-[78%] w-[78%] object-contain drop-shadow-[0_0_24px_rgba(0,229,255,0.35)]"
                draggable={false}
              />
            </div>
          </CardFrame>
        </div>

        {/* 正面：独立 3D 层，与背面对齐 */}
        <div
          className={cn(
            'absolute inset-0 overflow-hidden rounded-xl [backface-visibility:hidden] [transform:rotateY(180deg)_translateZ(1px)]',
            !flipped && 'pointer-events-none'
          )}
          style={{ WebkitBackfaceVisibility: 'hidden' }}
        >
          <CardFrame face="front" highlighted={highlighted} fill className="h-full w-full">
            {/* 正面水印：同背面 logo，清晰但压暗 */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 top-[18%] z-[1] flex items-center justify-center overflow-hidden"
              aria-hidden
            >
              <img
                src={brainLogoUrl}
                alt=""
                decoding="async"
                className="h-[78%] w-[78%] max-h-[11rem] object-contain opacity-[0.16] brightness-[0.4] contrast-75 saturate-50"
                draggable={false}
              />
            </div>
            <div className="relative z-10 flex h-full min-h-0 flex-col px-3.5 pb-3.5 pt-3.5 sm:px-4 sm:pb-4 sm:pt-4">
              <div className="shrink-0 text-left">
                <button
                  type="button"
                  title={copied ? copiedLabel : copyLabel}
                  aria-label={`${copied ? copiedLabel : copyLabel}: ${word.word}`}
                  onClick={(event) => {
                    void handleCopyWord(event);
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                  className="max-w-full cursor-copy text-left font-display text-sm font-semibold leading-snug break-words text-cyan-50 transition-colors hover:text-white sm:text-base"
                >
                  {word.word}
                </button>
                {copied ? (
                  <span className="ml-1.5 align-middle text-[10px] font-medium text-cyan-300/90">
                    {copiedLabel}
                  </span>
                ) : null}
              </div>

              <div className="mt-2 h-px w-full shrink-0 bg-cyan-400/20" aria-hidden />

              <div
                className={cn(
                  'scrollbar-chat mt-2.5 min-h-0 w-full flex-1 overflow-x-hidden overflow-y-auto pb-7 sm:mt-3',
                  !showDef && !userNote && 'pointer-events-none'
                )}
              >
                {showDef && word.definition.trim() ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: immediateDefinition ? 0.2 : 0.4, ease: 'easeOut' }}
                  >
                    <p
                      className="relative text-left text-[11px] leading-[1.55] break-words text-zinc-300 sm:text-xs"
                      title={word.definition}
                    >
                      {word.definition}
                    </p>
                  </motion.div>
                ) : null}
                {userNote ? (
                  <p
                    className={cn(
                      'text-left text-[11px] leading-[1.55] break-words text-cyan-100/80 sm:text-xs',
                      showDef && word.definition ? 'mt-2.5' : ''
                    )}
                  >
                    {userNote}
                  </p>
                ) : null}
              </div>
            </div>
            {flipped && canEditNote && onEditNote ? (
              <button
                type="button"
                title={editLabel}
                aria-label={editLabel}
                onClick={(e) => {
                  e.stopPropagation();
                  onEditNote(word);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className={cn(
                  'absolute bottom-2.5 right-2.5 z-20 inline-flex h-6 w-6 items-center justify-center rounded-full border transition-[color,background-color,border-color,box-shadow] sm:bottom-3 sm:right-3',
                  userNote
                    ? 'border-cyan-300/70 bg-cyan-400/25 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.55)] hover:border-cyan-200 hover:bg-cyan-400/35 hover:text-white'
                    : 'border-cyan-400/55 bg-cyan-500/20 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.4)] hover:border-cyan-300/80 hover:bg-cyan-400/30 hover:text-cyan-50'
                )}
              >
                <FontAwesomeIcon icon={faPen} className="h-3 w-3" />
              </button>
            ) : null}
          </CardFrame>
        </div>
      </motion.div>
    </motion.div>
  );
  })
);
