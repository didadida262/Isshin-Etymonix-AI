import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

/** 会话轮数兜底；直击要害 / 全量都以本局牌数为准 */
export const MAX_ROUNDS = 5;

export type PracticeMode = 'strike' | 'full' | 'wrong';

export function isSequentialPractice(mode: PracticeMode): boolean {
  return mode === 'full' || mode === 'strike' || mode === 'wrong';
}

export interface ActiveCard {
  word: string;
  definition: string;
  root: string;
  rootMeaning: string;
  mode?: 'roots' | 'words';
}

export type Verdict = '正确' | '错误';

interface StartSessionOptions {
  unitId?: number;
  serverRoundId?: string | null;
  library?: 'weixiaolv' | 'ielts';
  /** 本局目标轮数；默认 MAX_ROUNDS */
  maxRounds?: number;
  practiceMode?: PracticeMode;
}

interface GameSessionContextValue {
  active: boolean;
  round: number;
  maxRounds: number;
  practiceMode: PracticeMode;
  correct: number;
  wrong: number;
  judgedThisRound: boolean;
  /** 正在调用阅卷 API，轰炸页应暂停倒计时 */
  isJudging: boolean;
  /** 用户手动暂停：冻结倒计时与阅卷 */
  paused: boolean;
  currentCard: ActiveCard | null;
  showFinale: boolean;
  lastVerdict: Verdict | null;
  /** 最近一次阅卷/超时说明；答错时卡片用来展示解释 */
  lastFeedback: string | null;
  /** 服务端 study_rounds.id；未创建成功时为 null */
  serverRoundId: string | null;
  unitId: number | null;
  startSession: (opts?: StartSessionOptions) => void;
  stopSession: () => void;
  beginRound: (card: ActiveCard, round: number) => void;
  setJudging: (judging: boolean) => void;
  setPaused: (paused: boolean) => void;
  recordVerdict: (verdict: Verdict, feedback?: string) => void;
  registerAdvanceRound: (handler: (verdict: Verdict) => void) => void;
  unregisterAdvanceRound: () => void;
  completeSession: () => { serverRoundId: string | null; correct: number; wrong: number };
  dismissFinale: () => void;
  canJudge: boolean;
}

const GameSessionContext = createContext<GameSessionContextValue | null>(null);

export function GameSessionProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [round, setRound] = useState(0);
  const [maxRounds, setMaxRounds] = useState(MAX_ROUNDS);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('full');
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [judgedThisRound, setJudgedThisRound] = useState(false);
  const [isJudging, setIsJudging] = useState(false);
  const [paused, setPausedState] = useState(false);
  const [currentCard, setCurrentCard] = useState<ActiveCard | null>(null);
  const [showFinale, setShowFinale] = useState(false);
  const [lastVerdict, setLastVerdict] = useState<Verdict | null>(null);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const [serverRoundId, setServerRoundId] = useState<string | null>(null);
  const [unitId, setUnitId] = useState<number | null>(null);
  const advanceRoundRef = useRef<((verdict: Verdict) => void) | null>(null);
  const correctRef = useRef(0);
  const wrongRef = useRef(0);
  const serverRoundIdRef = useRef<string | null>(null);

  const startSession = useCallback((opts?: StartSessionOptions) => {
    correctRef.current = 0;
    wrongRef.current = 0;
    const rid = opts?.serverRoundId ?? null;
    serverRoundIdRef.current = rid;
    setServerRoundId(rid);
    setUnitId(opts?.unitId ?? null);
    setMaxRounds(
      opts?.maxRounds && opts.maxRounds > 0 ? opts.maxRounds : MAX_ROUNDS
    );
    setPracticeMode(opts?.practiceMode ?? 'full');
    setActive(true);
    setRound(0);
    setCorrect(0);
    setWrong(0);
    setJudgedThisRound(false);
    setIsJudging(false);
    setPausedState(false);
    setCurrentCard(null);
    setShowFinale(false);
    setLastVerdict(null);
    setLastFeedback(null);
  }, []);

  const stopSession = useCallback(() => {
    serverRoundIdRef.current = null;
    setServerRoundId(null);
    setUnitId(null);
    setActive(false);
    setRound(0);
    setMaxRounds(MAX_ROUNDS);
    setPracticeMode('full');
    setJudgedThisRound(false);
    setIsJudging(false);
    setPausedState(false);
    setCurrentCard(null);
    setShowFinale(false);
    setLastVerdict(null);
    setLastFeedback(null);
  }, []);

  const beginRound = useCallback((card: ActiveCard, roundNum: number) => {
    setRound(roundNum);
    setCurrentCard(card);
    setJudgedThisRound(false);
    setIsJudging(false);
    setLastVerdict(null);
    setLastFeedback(null);
  }, []);

  const setJudging = useCallback((judging: boolean) => {
    setIsJudging(judging);
  }, []);

  const setPaused = useCallback((next: boolean) => {
    setPausedState(next);
  }, []);

  const registerAdvanceRound = useCallback(
    (handler: (verdict: Verdict) => void) => {
      advanceRoundRef.current = handler;
    },
    []
  );

  const unregisterAdvanceRound = useCallback(() => {
    advanceRoundRef.current = null;
  }, []);

  const recordVerdict = useCallback((verdict: Verdict, feedback?: string) => {
    if (verdict === '正确') {
      correctRef.current += 1;
      setCorrect(correctRef.current);
    } else {
      wrongRef.current += 1;
      setWrong(wrongRef.current);
    }
    const note = feedback?.trim() || null;
    setJudgedThisRound(true);
    setLastVerdict(verdict);
    setLastFeedback(note);
    advanceRoundRef.current?.(verdict);
  }, []);

  const completeSession = useCallback(() => {
    setActive(false);
    setCurrentCard(null);
    setPausedState(false);
    setShowFinale(true);
    return {
      serverRoundId: serverRoundIdRef.current,
      correct: correctRef.current,
      wrong: wrongRef.current,
    };
  }, []);

  const dismissFinale = useCallback(() => {
    serverRoundIdRef.current = null;
    setServerRoundId(null);
    setUnitId(null);
    setShowFinale(false);
    setRound(0);
    setCorrect(0);
    setWrong(0);
    setJudgedThisRound(false);
    setPausedState(false);
    setCurrentCard(null);
    setLastVerdict(null);
    setLastFeedback(null);
  }, []);

  const canJudge =
    active && !!currentCard && !judgedThisRound && !showFinale && !paused;

  const value = useMemo(
    () => ({
      active,
      round,
      maxRounds,
      practiceMode,
      correct,
      wrong,
      judgedThisRound,
      isJudging,
      paused,
      currentCard,
      showFinale,
      lastVerdict,
      lastFeedback,
      serverRoundId,
      unitId,
      startSession,
      stopSession,
      beginRound,
      setJudging,
      setPaused,
      recordVerdict,
      registerAdvanceRound,
      unregisterAdvanceRound,
      completeSession,
      dismissFinale,
      canJudge,
    }),
    [
      active,
      round,
      maxRounds,
      practiceMode,
      correct,
      wrong,
      judgedThisRound,
      isJudging,
      paused,
      currentCard,
      showFinale,
      lastVerdict,
      lastFeedback,
      serverRoundId,
      unitId,
      startSession,
      stopSession,
      beginRound,
      setJudging,
      setPaused,
      recordVerdict,
      registerAdvanceRound,
      unregisterAdvanceRound,
      completeSession,
      dismissFinale,
      canJudge,
    ]
  );

  return (
    <GameSessionContext.Provider value={value}>{children}</GameSessionContext.Provider>
  );
}

export function useGameSession() {
  const ctx = useContext(GameSessionContext);
  if (!ctx) {
    throw new Error('useGameSession must be used within GameSessionProvider');
  }
  return ctx;
}

export function useGameSessionOptional() {
  return useContext(GameSessionContext);
}
