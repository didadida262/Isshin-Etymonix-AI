import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export const MAX_ROUNDS = 5;

export interface ActiveCard {
  word: string;
  definition: string;
  root: string;
  rootMeaning: string;
}

export type Verdict = '正确' | '错误';

interface StartSessionOptions {
  unitId?: number;
  serverSessionId?: string | null;
}

interface GameSessionContextValue {
  active: boolean;
  round: number;
  maxRounds: number;
  correct: number;
  wrong: number;
  judgedThisRound: boolean;
  /** 正在调用阅卷 API，轰炸页应暂停倒计时 */
  isJudging: boolean;
  currentCard: ActiveCard | null;
  showFinale: boolean;
  lastVerdict: Verdict | null;
  /** 服务端 study_sessions.id；未创建成功时为 null */
  serverSessionId: string | null;
  unitId: number | null;
  startSession: (opts?: StartSessionOptions) => void;
  stopSession: () => void;
  beginRound: (card: ActiveCard, round: number) => void;
  setJudging: (judging: boolean) => void;
  recordVerdict: (verdict: Verdict) => void;
  registerAdvanceRound: (handler: () => void) => void;
  unregisterAdvanceRound: () => void;
  completeSession: () => { serverSessionId: string | null; correct: number; wrong: number };
  dismissFinale: () => void;
  canJudge: boolean;
}

const GameSessionContext = createContext<GameSessionContextValue | null>(null);

export function GameSessionProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [round, setRound] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [judgedThisRound, setJudgedThisRound] = useState(false);
  const [isJudging, setIsJudging] = useState(false);
  const [currentCard, setCurrentCard] = useState<ActiveCard | null>(null);
  const [showFinale, setShowFinale] = useState(false);
  const [lastVerdict, setLastVerdict] = useState<Verdict | null>(null);
  const [serverSessionId, setServerSessionId] = useState<string | null>(null);
  const [unitId, setUnitId] = useState<number | null>(null);
  const advanceRoundRef = useRef<(() => void) | null>(null);
  const correctRef = useRef(0);
  const wrongRef = useRef(0);
  const serverSessionIdRef = useRef<string | null>(null);

  const startSession = useCallback((opts?: StartSessionOptions) => {
    correctRef.current = 0;
    wrongRef.current = 0;
    const sid = opts?.serverSessionId ?? null;
    serverSessionIdRef.current = sid;
    setServerSessionId(sid);
    setUnitId(opts?.unitId ?? null);
    setActive(true);
    setRound(0);
    setCorrect(0);
    setWrong(0);
    setJudgedThisRound(false);
    setIsJudging(false);
    setCurrentCard(null);
    setShowFinale(false);
    setLastVerdict(null);
  }, []);

  const stopSession = useCallback(() => {
    serverSessionIdRef.current = null;
    setServerSessionId(null);
    setUnitId(null);
    setActive(false);
    setRound(0);
    setJudgedThisRound(false);
    setIsJudging(false);
    setCurrentCard(null);
    setShowFinale(false);
    setLastVerdict(null);
  }, []);

  const beginRound = useCallback((card: ActiveCard, roundNum: number) => {
    setRound(roundNum);
    setCurrentCard(card);
    setJudgedThisRound(false);
    setIsJudging(false);
    setLastVerdict(null);
  }, []);

  const setJudging = useCallback((judging: boolean) => {
    setIsJudging(judging);
  }, []);

  const registerAdvanceRound = useCallback((handler: () => void) => {
    advanceRoundRef.current = handler;
  }, []);

  const unregisterAdvanceRound = useCallback(() => {
    advanceRoundRef.current = null;
  }, []);

  const recordVerdict = useCallback((verdict: Verdict) => {
    if (verdict === '正确') {
      correctRef.current += 1;
      setCorrect(correctRef.current);
    } else {
      wrongRef.current += 1;
      setWrong(wrongRef.current);
    }
    setJudgedThisRound(true);
    setLastVerdict(verdict);
    advanceRoundRef.current?.();
  }, []);

  const completeSession = useCallback(() => {
    setActive(false);
    setCurrentCard(null);
    setShowFinale(true);
    return {
      serverSessionId: serverSessionIdRef.current,
      correct: correctRef.current,
      wrong: wrongRef.current,
    };
  }, []);

  const dismissFinale = useCallback(() => {
    serverSessionIdRef.current = null;
    setServerSessionId(null);
    setUnitId(null);
    setShowFinale(false);
    setRound(0);
    setCorrect(0);
    setWrong(0);
    setJudgedThisRound(false);
    setCurrentCard(null);
    setLastVerdict(null);
  }, []);

  const canJudge = active && !!currentCard && !judgedThisRound && !showFinale;

  const value = useMemo(
    () => ({
      active,
      round,
      maxRounds: MAX_ROUNDS,
      correct,
      wrong,
      judgedThisRound,
      isJudging,
      currentCard,
      showFinale,
      lastVerdict,
      serverSessionId,
      unitId,
      startSession,
      stopSession,
      beginRound,
      setJudging,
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
      correct,
      wrong,
      judgedThisRound,
      isJudging,
      currentCard,
      showFinale,
      lastVerdict,
      serverSessionId,
      unitId,
      startSession,
      stopSession,
      beginRound,
      setJudging,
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
