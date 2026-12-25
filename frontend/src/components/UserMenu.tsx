import {
  faClockRotateLeft,
  faRightFromBracket,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import userAvatarUrl from '../assets/user-avatar.svg';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/cn';
import { AppSpinner } from './AppSpinner';
import { StudyLogModal } from './StudyLogModal';

interface UserMenuProps {
  className?: string;
  /** 下拉相对触发按钮的展开方向；侧栏底部用 right-end */
  menuPlacement?: 'bottom-end' | 'right-start' | 'right-end';
}

const TRANSLATIONS = {
  zh: {
    account: '账户信息',
    email: '邮箱',
    registered: '注册时间',
    lastLogin: '上次登录',
    signOut: '退出登录',
    studyLog: '作答日志',
    menuLabel: '用户菜单',
  },
  en: {
    account: 'Account',
    email: 'Email',
    registered: 'Registered',
    lastLogin: 'Last sign-in',
    signOut: 'Sign out',
    studyLog: 'Answer log',
    menuLabel: 'User menu',
  },
} as const;

function formatDate(value: string | null | undefined, lang: 'zh' | 'en'): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function UserAvatar({
  size = 'sm',
  className,
}: {
  size?: 'sm' | 'lg';
  className?: string;
}) {
  const dim = size === 'lg' ? 'h-14 w-14' : 'h-9 w-9';

  return (
    <img
      src={userAvatarUrl}
      alt=""
      className={cn(
        'shrink-0 rounded-full border border-cyan-500/25 object-cover shadow-[0_0_12px_rgba(34,211,238,0.12)]',
        dim,
        className
      )}
      draggable={false}
    />
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] text-zinc-500">{label}</dt>
      <dd className="mt-0.5 truncate text-xs text-zinc-200" title={value}>
        {value}
      </dd>
    </div>
  );
}

export function UserMenu({
  className = '',
  menuPlacement = 'bottom-end',
}: UserMenuProps) {
  const { user, signOut } = useAuth();
  const { lang } = useAppLanguage();
  const t = TRANSLATIONS[lang];
  const [open, setOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuPositionClass =
    menuPlacement === 'right-end'
      ? 'left-[calc(100%+0.5rem)] bottom-0'
      : menuPlacement === 'right-start'
        ? 'left-[calc(100%+0.5rem)] top-0'
        : 'right-0 top-[calc(100%+0.5rem)]';

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        close();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  if (!user) return null;

  const email = user.email ?? '—';

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setOpen(false);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t.menuLabel}
        title={email}
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400/60',
          open &&
            'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
        )}
      >
        <FontAwesomeIcon icon={faUser} className="h-4 w-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label={t.account}
            className={cn(
              'absolute z-50 w-[min(100vw-2rem,280px)] rounded-2xl border border-white/10 bg-zinc-900/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-md',
              menuPositionClass
            )}
            initial={{
              opacity: 0,
              scale: 0.97,
              ...(menuPlacement.startsWith('right') ? { x: -6 } : { y: -6 }),
            }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              scale: 0.97,
              ...(menuPlacement.startsWith('right') ? { x: -6 } : { y: -6 }),
            }}
            transition={{ duration: 0.15 }}
          >
            <div className="flex items-center gap-3 border-b border-white/[0.08] pb-3">
              <UserAvatar size="lg" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">{t.account}</p>
                <p className="truncate text-xs text-zinc-400" title={email}>
                  {email}
                </p>
              </div>
            </div>

            <dl className="mt-3 space-y-2.5">
              <DetailRow label={t.email} value={email} />
              <DetailRow
                label={t.registered}
                value={formatDate(user.created_at, lang)}
              />
              <DetailRow
                label={t.lastLogin}
                value={formatDate(user.last_sign_in_at, lang)}
              />
            </dl>

            <button
              type="button"
              onClick={() => {
                setLogOpen(true);
                setOpen(false);
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-200 transition-colors hover:border-cyan-500/40 hover:bg-cyan-500/15"
            >
              <FontAwesomeIcon icon={faClockRotateLeft} className="h-3.5 w-3.5" />
              {t.studyLog}
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-sm text-red-300 transition-colors hover:border-red-500/40 hover:bg-red-500/15 disabled:opacity-60"
            >
              {signingOut ? (
                <AppSpinner className="h-3.5 w-3.5" />
              ) : (
                <FontAwesomeIcon icon={faRightFromBracket} className="h-3.5 w-3.5" />
              )}
              {t.signOut}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <StudyLogModal open={logOpen} onClose={() => setLogOpen(false)} />
    </div>
  );
}
