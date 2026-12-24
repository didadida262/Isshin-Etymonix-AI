import { faArrowUp, faChevronDown, faChevronUp, faScaleBalanced, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import { useGameSessionOptional } from '../context/GameSessionContext';
import { useLlmSettings } from '../context/LlmSettingsContext';
import { sendChatStream, sendJudgeStream, type ChatMessagePayload } from '../lib/api';
import { recordAnswer } from '../lib/studyApi';
import {
  DOCKED_COLLAPSED_HEIGHT,
  DOCKED_INSET,
  DOCKED_TOP_OFFSET,
  getDockedExpandedHeight,
  getDockedWidth,
} from '../lib/chatDockLayout';
import { getChatUi } from '../lib/chatUiI18n';
import { cn } from '../lib/cn';

const POS_STORAGE_KEY = 'chat-panel-position';
const HEIGHT_STORAGE_KEY = 'chat-panel-height';
const VIEWPORT_MARGIN = 20;
const MOBILE_INSET = 8;
const MOBILE_BREAKPOINT = 768;
const MOBILE_EXPANDED_WIDTH = `calc(100vw - ${MOBILE_INSET * 2}px)`;
const MOBILE_EXPANDED_MIN_HEIGHT = 220;
const MOBILE_EXPANDED_MAX_HEIGHT = 320;
/** 初次加载默认位置：顶栏下方、右侧（与轰炸页顶栏高度对齐） */
const DEFAULT_COLLAPSED_TOP = 72;
const PANEL_WIDTH = 380;
const PANEL_HEIGHT = 480;
const PANEL_MIN_HEIGHT = 280;
/** 浮窗收起：圆形 logo 按钮 */
const COLLAPSED_LOGO_SIZE = 52;
const PANEL_RADIUS = 12;

function loadExpandedHeight(): number {
  try {
    const raw = localStorage.getItem(HEIGHT_STORAGE_KEY);
    const n = raw ? Number(raw) : PANEL_HEIGHT;
    if (Number.isFinite(n) && n >= PANEL_MIN_HEIGHT) return Math.round(n);
  } catch {
    /* ignore */
  }
  return PANEL_HEIGHT;
}

const panelTransition = { type: 'spring' as const, stiffness: 380, damping: 32 };
/** 圆形 FAB ↔ 面板外壳形变 */
const SHELL_MORPH_MS = 420;
const shellMorphCss = `${SHELL_MORPH_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
const contentEase = [0.22, 1, 0.36, 1] as const;

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

function parseJudgeVerdict(
  content: string
): { ok: boolean; word: string; rest: string } | null {
  const nl = content.indexOf('\n');
  const first = (nl === -1 ? content : content.slice(0, nl)).trim();
  const match = /^(✅|❌)\s+(.+)$/.exec(first);
  if (!match) return null;
  return {
    ok: match[1] === '✅',
    word: match[2].trim(),
    rest: nl === -1 ? '' : content.slice(nl).replace(/^\n+/, ''),
  };
}

function VerdictMark({ ok }: { ok: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-zinc-950',
        ok
          ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
          : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.65)]'
      )}
    >
      {ok ? (
        <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="currentColor">
          <path d="M6.35 12.15 2.55 8.35l1.2-1.2 2.6 2.6 5.9-5.9 1.2 1.2z" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="currentColor">
          <path d="M4.05 3.1 8 7.05 11.95 3.1l.95.95L8.95 8l3.95 3.95-.95.95L8 8.95 4.05 12.9l-.95-.95L7.05 8 3.1 4.05z" />
        </svg>
      )}
    </span>
  );
}

function JudgeVerdictBody({ content }: { content: string }) {
  const parsed = parseJudgeVerdict(content);
  if (!parsed) {
    return <p className="whitespace-pre-wrap break-words">{content}</p>;
  }
  return (
    <div>
      <div className="flex items-center gap-2">
        <VerdictMark ok={parsed.ok} />
        <span
          className={cn(
            'font-display text-[15px] font-bold tracking-wide',
            parsed.ok ? 'text-emerald-50' : 'text-rose-50'
          )}
          style={{
            textShadow: parsed.ok
              ? '0 0 12px rgba(110,231,183,0.7), 0 0 22px rgba(16,185,129,0.35)'
              : '0 0 12px rgba(253,164,175,0.7), 0 0 22px rgba(244,63,94,0.32)',
          }}
        >
          {parsed.word}
        </span>
      </div>
      {parsed.rest ? (
        <p className="mt-2 whitespace-pre-wrap break-words text-white/85">
          {parsed.rest}
        </p>
      ) : null}
    </div>
  );
}

let idCounter = 0;

export function ChatPanel() {
  const { lang } = useAppLanguage();
  const t = getChatUi(lang);
  const { getAccessToken } = useAuth();
  const { settings } = useLlmSettings();
  const game = useGameSessionOptional();
  const [isMobile, setIsMobile] = useState(
    () => window.innerWidth <= MOBILE_BREAKPOINT
  );
  const [collapsed, setCollapsed] = useState(true);
  /** FAB↔面板形变中：圆角保持矩形，避免 9999 半径拉出长胶囊 */
  const [shellMorphing, setShellMorphing] = useState(false);
  const shellMorphTimerRef = useRef<number | null>(null);
  const shellMorphMountedRef = useRef(false);
  const [llmConnected, setLlmConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  /** 与 loading 同步，供按键/输入回调同步读取，避免为锁输入去改 DOM 属性（会卸 IME） */
  const loadingRef = useRef(false);
  loadingRef.current = loading;
  const [error, setError] = useState('');
  const composingRef = useRef(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [expandedHeight, setExpandedHeight] = useState(loadExpandedHeight);
  const isResizingRef = useRef(false);
  const [mobileExpandedHeight, setMobileExpandedHeight] = useState(() =>
    Math.max(
      MOBILE_EXPANDED_MIN_HEIGHT,
      Math.min(Math.round(window.innerHeight * 0.42), MOBILE_EXPANDED_MAX_HEIGHT)
    )
  );
  const [viewportSize, setViewportSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  const scrollRef = useRef<HTMLDivElement>(null);
  /** 用户是否贴着底部；贴边↔浮窗改高度时若仍贴底则保持滚到最新 */
  const stickToBottomRef = useRef(true);
  const cardRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const dragActiveRef = useRef(false);
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const dragRafRef = useRef(0);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);
  const positionRef = useRef(position);
  positionRef.current = position;
  const DRAG_THRESHOLD_PX = 4;

  const clampPosition = useCallback(
    (x: number, y: number, size?: { width: number; height: number }) => {
      const el = cardRef.current;
      const w = size?.width ?? el?.offsetWidth ?? PANEL_WIDTH;
      const h = size?.height ?? el?.offsetHeight ?? PANEL_HEIGHT;
      const margin = isMobile ? MOBILE_INSET : VIEWPORT_MARGIN;
      return {
        x: Math.max(margin, Math.min(x, window.innerWidth - w - margin)),
        y: Math.max(margin, Math.min(y, window.innerHeight - h - margin)),
      };
    },
    [isMobile]
  );

  const clampPositionForCollapsed = useCallback(
    (x: number, y: number, isCollapsed: boolean, docked = false) => {
      const width = isCollapsed
        ? docked
          ? getDockedWidth(window.innerWidth)
          : COLLAPSED_LOGO_SIZE
        : isMobile
          ? window.innerWidth - MOBILE_INSET * 2
          : PANEL_WIDTH;
      const height = isCollapsed
        ? docked
          ? DOCKED_COLLAPSED_HEIGHT
          : COLLAPSED_LOGO_SIZE
        : isMobile
          ? mobileExpandedHeight
          : expandedHeight;
      return clampPosition(x, y, { width, height });
    },
    [clampPosition, expandedHeight, isMobile, mobileExpandedHeight]
  );

  const initPosition = useCallback(() => {
    const el = cardRef.current;
    if (!el) return;
    const saved = localStorage.getItem(POS_STORAGE_KEY);
    if (saved) {
      try {
        const { x, y } = JSON.parse(saved) as { x: number; y: number };
        if (typeof x === 'number' && typeof y === 'number') {
          setPosition(clampPositionForCollapsed(x, y, collapsed, !!game?.active));
          return;
        }
      } catch {
        /* ignore */
      }
    }
    setPosition(
      clampPositionForCollapsed(
        window.innerWidth - COLLAPSED_LOGO_SIZE - (isMobile ? MOBILE_INSET : VIEWPORT_MARGIN),
        DEFAULT_COLLAPSED_TOP,
        collapsed,
        false
      )
    );
  }, [clampPositionForCollapsed, collapsed, game?.active, isMobile]);

  const scrollChatToBottom = useCallback((force = false) => {
    const el = scrollRef.current;
    if (!el) return;
    if (!force && !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  const onChatScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = dist <= 56;
  }, []);

  useEffect(() => {
    stickToBottomRef.current = true;
    scrollChatToBottom(true);
  }, [messages, loading, scrollChatToBottom]);

  /** 面板高度动画 / 贴边切换时，clientHeight 变化会导致「看起来往上跳」——贴底则持续纠正 */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || collapsed) return;
    const ro = new ResizeObserver(() => {
      scrollChatToBottom(false);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [collapsed, scrollChatToBottom, game?.active]);

  /** 贴边→浮窗形变结束后再钉一次底，避免过渡帧漏掉 */
  useEffect(() => {
    if (game?.active || collapsed) return;
    const t = window.setTimeout(() => scrollChatToBottom(false), SHELL_MORPH_MS + 64);
    return () => window.clearTimeout(t);
  }, [game?.active, collapsed, scrollChatToBottom]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      // 拖拽中禁止 initPosition，否则会闪回 localStorage/默认坐标
      if (isDraggingRef.current || isResizingRef.current) return;
      initPosition();
    });
    const onResize = () => {
      if (isDraggingRef.current || isResizingRef.current) return;
      const mobile = window.innerWidth <= MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      setViewportSize({ width: window.innerWidth, height: window.innerHeight });
      setMobileExpandedHeight(
        Math.max(
          MOBILE_EXPANDED_MIN_HEIGHT,
          Math.min(Math.round(window.innerHeight * 0.42), MOBILE_EXPANDED_MAX_HEIGHT)
        )
      );
      setExpandedHeight((h) => {
        const top = positionRef.current?.y ?? DEFAULT_COLLAPSED_TOP;
        const margin = mobile ? MOBILE_INSET : VIEWPORT_MARGIN;
        const maxH = Math.max(
          PANEL_MIN_HEIGHT,
          Math.round(window.innerHeight - top - margin)
        );
        return Math.min(h, maxH);
      });
      setPosition((p) => (p && !game?.active ? clampPosition(p.x, p.y) : p));
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [game?.active, initPosition, clampPosition]);

  /** 仅在收起/展开切换时校正位置；拖拽/拉高时不要反复 clamp（否则会闪） */
  useEffect(() => {
    if (isMobile || game?.active) return;
    if (isDraggingRef.current || isResizingRef.current || !position) return;
    setPosition((p) => {
      if (!p) return p;
      const next = clampPositionForCollapsed(p.x, p.y, collapsed, false);
      return next.x === p.x && next.y === p.y ? p : next;
    });
    // 故意不把 position / expandedHeight 放进 deps，避免拖拽中循环 setState
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only reclamp on collapse toggle
  }, [collapsed, isMobile, game?.active]);

  /** 开始答题后：右侧贴边、近全高，并自动展开；结束挑战不强制收起 */
  useEffect(() => {
    if (game?.active) {
      setCollapsed(false);
      setPosition(null);
      return;
    }
    // 仅从贴边模式回到浮窗位置，不改 collapsed
    requestAnimationFrame(() => initPosition());
  }, [game?.active, initPosition]);

  /** 回到单元列表 / 首页时自动收起，避免挡住卡片 */
  useEffect(() => {
    const collapseOffBombard = () => {
      const path = window.location.hash.replace(/^#/, '').split('?')[0] || '';
      if (!path.startsWith('bombard')) {
        setCollapsed(true);
      }
    };
    collapseOffBombard();
    window.addEventListener('hashchange', collapseOffBombard);
    return () => window.removeEventListener('hashchange', collapseOffBombard);
  }, []);

  /**
   * 仅「新开一局」拿到新的 serverRoundId 时清空对话。
   * 结束/返回时 id 变为 null 不清理，浮窗回到单元页仍保留刚才的阅卷内容。
   */
  const prevServerRoundIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const id = game?.serverRoundId ?? null;
    const prev = prevServerRoundIdRef.current;
    prevServerRoundIdRef.current = id;
    if (prev === undefined) return;
    if (id && id !== prev) {
      setMessages([]);
      setError('');
    }
  }, [game?.serverRoundId]);

  const showJudgeInputPrompt = !collapsed && !!game?.canJudge;
  const prevJudgePromptRef = useRef(false);

  /** 仅在失焦时聚焦，避免对已聚焦输入框再次 focus() 重置系统输入法 */
  const focusInputIfNeeded = useCallback(() => {
    const el = textareaRef.current;
    if (!el || el.disabled || document.activeElement === el) return;
    el.focus({ preventScroll: true });
  }, []);

  /**
   * 只在「开始可阅卷」且当前未聚焦时补一次焦点。
   * 不要按 word 每轮重 focus；也不要在已聚焦时再调 focus（会搅动 macOS 输入法）。
   */
  useEffect(() => {
    const ready = showJudgeInputPrompt && !loading;
    const becameReady = ready && !prevJudgePromptRef.current;
    prevJudgePromptRef.current = ready;
    if (!becameReady) return;
    if (document.activeElement === textareaRef.current) return;
    const t = window.setTimeout(() => focusInputIfNeeded(), 420);
    return () => window.clearTimeout(t);
  }, [showJudgeInputPrompt, loading, focusInputIfNeeded]);

  useEffect(
    () => () => {
      dragCleanupRef.current?.();
      resizeCleanupRef.current?.();
      if (shellMorphTimerRef.current != null) {
        window.clearTimeout(shellMorphTimerRef.current);
      }
    },
    []
  );

  /** 展开/收起时进入形变态：尺寸动画期间不用全圆角 */
  useEffect(() => {
    if (!shellMorphMountedRef.current) {
      shellMorphMountedRef.current = true;
      return;
    }
    if (game?.active) {
      setShellMorphing(false);
      return;
    }
    setShellMorphing(true);
    if (shellMorphTimerRef.current != null) {
      window.clearTimeout(shellMorphTimerRef.current);
    }
    shellMorphTimerRef.current = window.setTimeout(() => {
      setShellMorphing(false);
      shellMorphTimerRef.current = null;
    }, SHELL_MORPH_MS + 48);
  }, [collapsed, game?.active]);

  const maxFloatingHeight = useCallback(
    (top: number) => {
      const margin = isMobile ? MOBILE_INSET : VIEWPORT_MARGIN;
      return Math.max(
        PANEL_MIN_HEIGHT,
        Math.round(window.innerHeight - top - margin)
      );
    },
    [isMobile]
  );

  /** 浮窗展开态：底部拖拽拉高/压低（直接改 DOM + rAF，避免 motion/clamp 打架闪烁） */
  const handleResizeStart = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (collapsed || game?.active) return;
      e.preventDefault();
      e.stopPropagation();

      const startY = e.clientY;
      const startH = isMobile ? mobileExpandedHeight : expandedHeight;
      const liveHRef = { current: startH };
      const top =
        position?.y ??
        cardRef.current?.getBoundingClientRect().top ??
        DEFAULT_COLLAPSED_TOP;
      const panelEl = cardRef.current;

      isResizingRef.current = true;
      setIsResizing(true);
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'ns-resize';

      const onMove = (ev: PointerEvent) => {
        const maxH = maxFloatingHeight(top);
        const minH = isMobile ? MOBILE_EXPANDED_MIN_HEIGHT : PANEL_MIN_HEIGHT;
        const next = Math.max(
          minH,
          Math.min(maxH, Math.round(startH + (ev.clientY - startY)))
        );
        if (next === liveHRef.current) return;
        liveHRef.current = next;
        // 拖拽过程只改 DOM，不每帧 setState，避免 Framer / React 重绘闪烁
        if (panelEl) panelEl.style.height = `${next}px`;
      };

      const onUp = () => {
        cancelAnimationFrame(dragRafRef.current);
        isResizingRef.current = false;
        setIsResizing(false);
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        resizeCleanupRef.current = null;

        const finalH = liveHRef.current;
        if (isMobile) setMobileExpandedHeight(finalH);
        else {
          setExpandedHeight(finalH);
          try {
            localStorage.setItem(HEIGHT_STORAGE_KEY, String(finalH));
          } catch {
            /* ignore */
          }
        }
        setPosition((p) =>
          p ? clampPositionForCollapsed(p.x, p.y, false, false) : p
        );
      };

      resizeCleanupRef.current = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
        isResizingRef.current = false;
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [
      clampPositionForCollapsed,
      collapsed,
      expandedHeight,
      game?.active,
      isMobile,
      maxFloatingHeight,
      mobileExpandedHeight,
      position?.y,
    ]
  );

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, []);

  useEffect(() => {
    resizeTextarea();
  }, [input, resizeTextarea]);

  useEffect(() => {
    const baseUrl = settings.baseUrl.trim();
    const apiKey = settings.apiKey.trim();
    const model = settings.model.trim();
    setLlmConnected(Boolean(baseUrl && apiKey && model));
  }, [settings.baseUrl, settings.apiKey, settings.model]);

  const endDrag = useCallback(
    (clientX: number, clientY: number) => {
      if (!isDraggingRef.current) return;
      const didDrag = dragActiveRef.current;
      const shouldExpandOnTap = collapsed && !game?.active && !didDrag;
      isDraggingRef.current = false;
      dragActiveRef.current = false;
      setIsDragging(false);
      document.body.style.userSelect = '';
      document.body.style.touchAction = '';
      cancelAnimationFrame(dragRafRef.current);

      if (didDrag) {
        const next = clampPosition(
          clientX - dragOffsetRef.current.x,
          clientY - dragOffsetRef.current.y
        );
        setPosition(next);
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(next));
      } else if (shouldExpandOnTap) {
        setCollapsed(false);
        if (!game?.active) {
          setPosition((p) =>
            p ? clampPositionForCollapsed(p.x, p.y, false, false) : p
          );
        }
      }

      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    },
    [clampPosition, clampPositionForCollapsed, collapsed, game?.active]
  );

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (game?.active || e.button !== 0 || loading) return;
    e.preventDefault();
    e.stopPropagation();

    const panelEl = cardRef.current;
    const fallbackPos = (() => {
      if (position) return position;
      const rect = panelEl?.getBoundingClientRect();
      if (!rect) return { x: MOBILE_INSET, y: DEFAULT_COLLAPSED_TOP };
      return clampPosition(rect.left, rect.top);
    })();

    // 若当前还在用 right 锚定，先切到 left/top，避免首帧坐标跳变
    if (!position) {
      setPosition(fallbackPos);
      positionRef.current = fallbackPos;
    }

    dragOffsetRef.current = { x: e.clientX - fallbackPos.x, y: e.clientY - fallbackPos.y };
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    const latestPointerRef = { current: { x: e.clientX, y: e.clientY } };
    dragActiveRef.current = false;
    isDraggingRef.current = true;

    const onMove = (ev: PointerEvent) => {
      if (!isDraggingRef.current) return;
      if (ev.cancelable) ev.preventDefault();
      latestPointerRef.current = { x: ev.clientX, y: ev.clientY };

      if (!dragActiveRef.current) {
        const dx = ev.clientX - pointerStartRef.current.x;
        const dy = ev.clientY - pointerStartRef.current.y;
        if (dx * dx + dy * dy < DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX) return;
        dragActiveRef.current = true;
        setIsDragging(true);
        document.body.style.userSelect = 'none';
        document.body.style.touchAction = 'none';
      }

      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = requestAnimationFrame(() => {
        const { x: cx, y: cy } = latestPointerRef.current;
        const next = clampPosition(
          cx - dragOffsetRef.current.x,
          cy - dragOffsetRef.current.y
        );
        positionRef.current = next;
        setPosition(next);
      });
    };

    const onUp = (ev: PointerEvent) => endDrag(ev.clientX, ev.clientY);

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    dragCleanupRef.current = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  };

  const submit = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    if (!settings.baseUrl.trim() || !settings.apiKey.trim() || !settings.model.trim()) {
      setError(t.settingsRequired);
      return;
    }

    const accessToken = await getAccessToken();
    if (!accessToken) {
      setError(t.settingsRequired);
      return;
    }

    const userMsg: ChatMessage = { id: ++idCounter, role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setError('');
    setLoading(true);

    const assistantId = ++idCounter;

    try {
      if (game?.canJudge && game.currentCard) {
        const card = game.currentCard;
        game.setJudging(true);
        setMessages((prev) => [
          ...prev,
          { id: assistantId, role: 'assistant', content: '' },
        ]);
        try {
          const judgeMode = card.mode ?? (card.root ? 'roots' : 'words');
          // Coalesce stream tokens — per-token setState janks the dock + card layer.
          let pendingDelta = '';
          let flushTimer: ReturnType<typeof setTimeout> | undefined;
          const flushDelta = () => {
            if (!pendingDelta) return;
            const chunk = pendingDelta;
            pendingDelta = '';
            setMessages((prev) => {
              const existing = prev.find((m) => m.id === assistantId);
              if (!existing) {
                return [...prev, { id: assistantId, role: 'assistant', content: chunk }];
              }
              return prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + chunk } : m
              );
            });
          };
          const result = await sendJudgeStream(
            {
              word: card.word,
              definition: card.definition,
              root: card.root,
              rootMeaning: card.rootMeaning,
              userExplanation: text,
              mode: judgeMode,
            },
            settings,
            accessToken,
            (delta) => {
              pendingDelta += delta;
              if (flushTimer) return;
              flushTimer = setTimeout(() => {
                flushTimer = undefined;
                flushDelta();
              }, 50);
            }
          );
          if (flushTimer) clearTimeout(flushTimer);
          flushDelta();
          if (game.serverRoundId && game.unitId != null) {
            void recordAnswer(accessToken, {
              roundId: game.serverRoundId,
              unitId: game.unitId,
              roundNo: game.round || 1,
              word: card.word,
              definition: card.definition,
              root: card.root || (judgeMode === 'words' ? '—' : ''),
              rootMeaning: card.rootMeaning,
              userExplanation: text,
              verdict: result.verdict,
              feedback: result.feedback,
            });
          }
          game.recordVerdict(result.verdict);
          const verdictColor = result.verdict === '正确' ? '✅' : '❌';
          const reply = `${verdictColor} ${card.word}\n\n${result.feedback}`;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: reply } : m))
          );
        } finally {
          game.setJudging(false);
        }
      } else {
        setMessages((prev) => [
          ...prev,
          { id: assistantId, role: 'assistant', content: '' },
        ]);
        const history: ChatMessagePayload[] = messages.map((m) => ({
          role: m.role,
          content: m.content,
        }));
        let pendingDelta = '';
        let flushTimer: ReturnType<typeof setTimeout> | undefined;
        const flushDelta = () => {
          if (!pendingDelta) return;
          const chunk = pendingDelta;
          pendingDelta = '';
          setMessages((prev) => {
            const existing = prev.find((m) => m.id === assistantId);
            if (!existing) {
              return [...prev, { id: assistantId, role: 'assistant', content: chunk }];
            }
            return prev.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + chunk } : m
            );
          });
        };
        await sendChatStream(
          text,
          history,
          settings,
          accessToken,
          (delta) => {
            pendingDelta += delta;
            if (flushTimer) return;
            flushTimer = setTimeout(() => {
              flushTimer = undefined;
              flushDelta();
            }, 50);
          }
        );
        if (flushTimer) clearTimeout(flushTimer);
        flushDelta();
        setMessages((prev) => {
          const hasReply = prev.some((m) => m.id === assistantId && m.content.trim());
          if (hasReply) return prev;
          return [...prev, { id: assistantId, role: 'assistant', content: t.noReply }];
        });
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : t.requestFailed;
      const timedOut =
        (err instanceof Error && err.name === 'TimeoutError') ||
        /aborted|timeout|timed out|信号被中止/i.test(raw);
      const msg = timedOut ? t.timeoutHint : raw;
      setError(msg);
      if (/api\s*key|认证|连接|网络|401|403|fetch/i.test(msg)) {
        setLlmConnected(false);
      }
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== assistantId),
        { id: assistantId, role: 'assistant', content: `${t.errorPrefix}${msg}` },
      ]);
    } finally {
      setLoading(false);
      // 不在此处 focus：字段若仍聚焦，再 focus 也会搅动 macOS 输入法
    }
  }, [game, input, loading, messages, settings, t, getAccessToken]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // 组字中的 Enter 只确认候选，不提交
    if (e.nativeEvent.isComposing || e.keyCode === 229 || composingRef.current) {
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (loadingRef.current) return;
      void submit();
    }
  };

  const isDocked = !!game?.active;
  const collapsedLogo = collapsed && !isDocked;
  const positioned = !isDocked && position !== null;
  const canSend = input.trim().length > 0 && !loading;
  const dockedWidth = getDockedWidth(viewportSize.width);
  const dockedTop = (() => {
    if (!isDocked) return DOCKED_TOP_OFFSET;
    const header = document.querySelector('header');
    const headerBottom = header?.getBoundingClientRect().bottom ?? DOCKED_TOP_OFFSET;
    return Math.round(headerBottom + DOCKED_INSET);
  })();
  const dockedExpandedHeight = getDockedExpandedHeight(viewportSize.height, dockedTop);

  const panelWidth = isDocked
    ? dockedWidth
    : collapsedLogo
      ? COLLAPSED_LOGO_SIZE
      : isMobile
        ? MOBILE_EXPANDED_WIDTH
        : PANEL_WIDTH;
  const panelHeight = isDocked
    ? collapsed
      ? DOCKED_COLLAPSED_HEIGHT
      : dockedExpandedHeight
    : collapsedLogo
      ? COLLAPSED_LOGO_SIZE
      : isMobile
        ? mobileExpandedHeight
        : expandedHeight;
  // 形变中强制矩形圆角，避免 9999→12 插值变成长胶囊
  const panelRadius = isDocked
    ? collapsed
      ? 8
      : PANEL_RADIUS
    : collapsedLogo && !shellMorphing
      ? COLLAPSED_LOGO_SIZE / 2
      : PANEL_RADIUS;
  const showHeightResize = !collapsed && !collapsedLogo && !isDocked;
  const layoutLocked = isDragging || isResizing;

  const expandFromFab = () => {
    setCollapsed(false);
    if (!isDocked) {
      setPosition((p) =>
        p ? clampPositionForCollapsed(p.x, p.y, false, false) : p
      );
    }
  };

  return (
    <motion.div
      id="judge-chat-panel"
      ref={cardRef}
      className={cn(
        'fixed z-50 flex flex-col overflow-hidden',
        'border border-white/[0.14]',
        collapsedLogo
          ? 'border-cyan-500/35 bg-zinc-900/95'
          : 'bg-gradient-to-br from-zinc-800 via-zinc-900 to-slate-950',
        !collapsed && game?.canJudge && 'border-cyan-400/50'
      )}
      style={{
        left: isDocked ? undefined : positioned ? position.x : undefined,
        top: isDocked
          ? collapsed
            ? undefined
            : dockedTop
          : positioned
            ? position.y
            : isMobile
              ? undefined
              : DEFAULT_COLLAPSED_TOP,
        right: isDocked
          ? DOCKED_INSET
          : positioned
            ? 'auto'
            : isMobile
              ? MOBILE_INSET
              : VIEWPORT_MARGIN,
        bottom: isDocked
          ? collapsed
            ? `max(${DOCKED_INSET}px, env(safe-area-inset-bottom, 0px))`
            : undefined
          : positioned
            ? 'auto'
            : isMobile
              ? MOBILE_INSET
              : undefined,
        // 宽高走 style，避免 Framer 每帧 spring 插值 height 导致拖拽闪烁
        width: panelWidth,
        height: panelHeight,
        borderRadius: panelRadius,
        transformOrigin: 'top left',
        transition: layoutLocked
          ? 'none'
          : [
              `width ${shellMorphCss}`,
              `height ${shellMorphCss}`,
              // 圆角不跟尺寸长时插值，形变中保持 PANEL_RADIUS，结束再吸附成圆
              `border-radius ${shellMorphing ? '0ms' : '160ms'} ease`,
              `box-shadow ${shellMorphCss}`,
              `border-color ${shellMorphCss}`,
              `background ${shellMorphCss}`,
            ].join(', '),
        boxShadow: collapsedLogo
          ? '0 12px 32px -10px rgba(0,0,0,0.65), 0 0 0 1px rgba(34,211,238,0.28), 0 0 20px -6px rgba(34,211,238,0.35)'
          : game?.canJudge
            ? '0 24px 56px -16px rgba(0,0,0,0.72), 0 0 0 1px rgba(34,211,238,0.4), 0 0 32px -10px rgba(34,211,238,0.35)'
            : '0 24px 56px -16px rgba(0,0,0,0.68), 0 0 0 1px rgba(255,255,255,0.08), inset 0 1px 0 rgba(255,255,255,0.06)',
      }}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={layoutLocked ? { duration: 0 } : panelTransition}
      onAnimationComplete={() => {
        if (
          isDocked ||
          isDraggingRef.current ||
          isResizingRef.current ||
          !position
        ) {
          return;
        }
        setPosition((p) => (p ? clampPosition(p.x, p.y) : p));
      }}
    >
      <div className="relative h-full min-h-0 w-full overflow-hidden">
        <AnimatePresence initial={false} mode="sync">
          {collapsedLogo ? (
            <motion.div
              key="fab-face"
              className="absolute inset-0 z-10 flex select-none items-center justify-center"
              style={{
                cursor: loading ? 'default' : isDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
              }}
              initial={false}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{
                opacity: 0,
                scale: 0.84,
                transition: { duration: 0.16, ease: contentEase },
              }}
              onPointerDown={handleDragStart}
              title={`${t.judgeName} — ${t.expand}`}
              role="button"
              aria-label={t.expandJudge}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  expandFromFab();
                }
              }}
            >
              <motion.div
                className="flex h-9 w-9 items-center justify-center rounded-full border border-indigo-400/35 bg-gradient-to-br from-indigo-600/45 via-violet-600/35 to-cyan-700/30 shadow-[0_0_14px_rgba(99,102,241,0.38)]"
                aria-hidden
                layout={false}
              >
                <FontAwesomeIcon
                  icon={faScaleBalanced}
                  className="h-4 w-4 text-cyan-100"
                />
              </motion.div>
              <span
                className={cn(
                  'absolute right-1.5 top-1.5 h-2 w-2 rounded-full border border-zinc-900',
                  llmConnected
                    ? 'bg-emerald-400 animate-breathe-dot'
                    : 'bg-zinc-500'
                )}
                title={llmConnected ? t.llmConnected : t.llmDisconnected}
                aria-hidden
              />
            </motion.div>
          ) : (
            <motion.div
              key="panel-face"
              className="absolute inset-0 z-0 flex min-h-0 w-full flex-col overflow-hidden"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{
                opacity: 0,
                transition: { duration: 0.12, ease: contentEase },
              }}
              transition={{
                duration: 0.28,
                delay: 0.14,
                ease: contentEase,
              }}
            >
        <div
          className={cn(
            'flex h-10 shrink-0 select-none items-center gap-2 px-2.5',
            !collapsed && 'border-b border-white/[0.1] bg-white/[0.03]'
          )}
          style={{
            cursor:
              isDocked || isMobile
                ? 'default'
                : loading
                  ? 'default'
                  : isDragging
                    ? 'grabbing'
                    : 'grab',
            touchAction: 'none',
          }}
          onPointerDown={handleDragStart}
          title={isDocked || isMobile ? t.panelTitle : t.dragTitle}
        >
          <span
            className={cn(
              'inline-block h-2 w-2 shrink-0 rounded-full',
              llmConnected
                ? 'bg-emerald-400 animate-breathe-dot'
                : 'bg-zinc-500'
            )}
            title={
              llmConnected
                ? t.llmConnected
                : t.llmDisconnected
            }
          />
          <span
            className={cn(
              'shrink-0 font-medium text-white/85',
              collapsed ? 'text-sm tracking-wide' : 'text-xs'
            )}
          >
            {t.judgeName}
          </span>
          <div className="ml-auto flex min-w-0 shrink items-center gap-1.5">
            <button
              type="button"
              aria-label={collapsed ? t.expandJudge : t.collapseJudge}
              aria-expanded={!collapsed}
              title={collapsed ? t.expand : t.collapse}
              className="inline-flex shrink-0 items-center justify-center p-0.5 text-white/45 transition-colors hover:text-white/75"
              onClick={() => {
                setCollapsed((v) => {
                  const next = !v;
                  if (!isDocked) {
                    setPosition((p) => (p ? clampPositionForCollapsed(p.x, p.y, next, false) : p));
                  }
                  return next;
                });
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <FontAwesomeIcon
                icon={collapsed ? faChevronUp : faChevronDown}
                className="h-2.5 w-2.5"
              />
            </button>
          </div>
        </div>

        <AnimatePresence initial={false} mode="popLayout">
          {!collapsed && (
            <motion.div
              key="body"
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.28, delay: 0.06, ease: contentEase }}
            >
              <div
                ref={scrollRef}
                onScroll={onChatScroll}
                className="scrollbar-chat min-h-0 flex-1 select-text space-y-3 overflow-y-auto px-3 py-3"
              >
                {messages.length === 0 && !loading && (
                  <div
                    className={cn(
                      'flex flex-col items-center justify-center px-2 text-center',
                      isDocked ? 'min-h-0 py-4' : 'min-h-[140px] py-6'
                    )}
                  >
                    <p className="text-sm font-medium text-cyan-200/90">{t.emptyTitle}</p>
                    <p className="mt-2 max-w-[260px] text-xs leading-relaxed text-white/40">
                      {game?.paused && game.active
                        ? t.emptyPaused
                        : game?.canJudge && game.currentCard
                          ? (game.currentCard.mode === 'words' || !game.currentCard.root
                              ? t.emptyCanJudgeWord
                              : t.emptyCanJudge)(game.currentCard.word)
                          : game?.active
                            ? t.emptyAfterJudge
                            : t.emptyIdle}
                    </p>
                  </div>
                )}
                {messages.map((msg) => {
                  const isThinkingBubble =
                    msg.role === 'assistant' &&
                    !msg.content.trim() &&
                    loading;
                  if (msg.role === 'assistant' && !msg.content.trim() && !isThinkingBubble) {
                    return null;
                  }
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className="max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-relaxed"
                        style={{
                          background:
                            msg.role === 'user'
                              ? 'linear-gradient(135deg, #4f46e5, #6366f1)'
                              : 'rgba(255,255,255,0.09)',
                          color: msg.role === 'user' ? '#fff' : 'rgba(255,255,255,0.9)',
                          border:
                            msg.role === 'assistant'
                              ? '1px solid rgba(255,255,255,0.12)'
                              : 'none',
                        }}
                      >
                        {isThinkingBubble ? (
                          <div className="flex items-center gap-2 text-xs text-white/45">
                            <FontAwesomeIcon
                              icon={faSpinner}
                              className="animate-spin text-indigo-400"
                            />
                            {game?.canJudge ? t.judging : t.thinking}
                          </div>
                        ) : msg.role === 'assistant' ? (
                          <JudgeVerdictBody content={msg.content} />
                        ) : (
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {error && (
                <p className="shrink-0 px-3 pb-1 text-xs text-red-400/90">{error}</p>
              )}

              <div className="shrink-0 border-t border-white/[0.07] p-3">
                {showJudgeInputPrompt && (
                  <p className="mb-2 flex items-center gap-2 text-xs font-medium text-cyan-300/95">
                    <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                    {game?.currentCard?.mode === 'words' ||
                    (game?.currentCard && !game.currentCard.root)
                      ? t.judgeInputPromptWord
                      : t.judgeInputPrompt}
                  </p>
                )}
                <div
                  className={cn(
                    'flex items-end gap-2 rounded-xl border px-2 py-2 transition-colors',
                    showJudgeInputPrompt
                      ? 'border-cyan-400/55 bg-cyan-950/25 shadow-[inset_0_0_12px_-8px_rgba(34,211,238,0.2)]'
                      : 'border-white/10 bg-white/[0.04]'
                  )}
                  style={
                    isMobile || isDocked
                      ? { paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }
                      : undefined
                  }
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onCompositionStart={() => {
                      composingRef.current = true;
                    }}
                    onCompositionEnd={() => {
                      composingRef.current = false;
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      game?.paused && game.active
                        ? t.placeholderPaused
                        : game?.canJudge && game.currentCard
                          ? (game.currentCard.mode === 'words' || !game.currentCard.root
                              ? t.placeholderCanJudgeWord
                              : t.placeholderCanJudge)(game.currentCard.word)
                          : game?.active
                            ? t.placeholderAfterJudge
                            : t.placeholderIdle
                    }
                    /* 阅卷中绝不用 disabled/readOnly：二者都会拆掉系统 IME 连接，下一轮变回英文 */
                    disabled={!!game?.paused && !!game.active && !game.judgedThisRound}
                    className={cn(
                      'max-h-[120px] min-h-[24px] min-w-0 flex-1 resize-none bg-transparent px-1 py-1 text-sm outline-none disabled:opacity-50',
                      showJudgeInputPrompt
                        ? 'text-white placeholder:text-cyan-200/45'
                        : 'text-white/90 placeholder:text-white/25'
                    )}
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      // 避免按钮抢焦点导致 textarea blur → 系统输入法被重置
                      e.preventDefault();
                    }}
                    onClick={() => void submit()}
                    disabled={!canSend}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-opacity disabled:opacity-35"
                    style={{
                      background: canSend
                        ? 'linear-gradient(135deg, #6366f1, #4f46e5)'
                        : 'rgba(255,255,255,0.1)',
                    }}
                    title={t.send}
                  >
                    {loading ? (
                      <FontAwesomeIcon icon={faSpinner} className="h-3.5 w-3.5 animate-spin text-white" />
                    ) : (
                      <FontAwesomeIcon icon={faArrowUp} className="h-3.5 w-3.5 text-white" />
                    )}
                  </button>
                </div>
              </div>

              {showHeightResize ? (
                <div
                  role="separator"
                  aria-orientation="horizontal"
                  aria-label={t.resizeHeight}
                  title={t.resizeHeight}
                  onPointerDown={handleResizeStart}
                  className={cn(
                    'group flex h-3 shrink-0 cursor-ns-resize select-none items-center justify-center border-t border-white/[0.06]',
                    'bg-white/[0.02] transition-colors hover:bg-cyan-500/10',
                    isResizing && 'bg-cyan-500/15'
                  )}
                >
                  <span
                    className={cn(
                      'h-0.5 w-8 rounded-full bg-white/25 transition-colors',
                      'group-hover:bg-cyan-300/70',
                      isResizing && 'bg-cyan-300'
                    )}
                    aria-hidden
                  />
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
