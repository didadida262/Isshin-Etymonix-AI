import {
  faCamera,
  faCheck,
  faPen,
  faRightFromBracket,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion } from 'framer-motion';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { createPortal } from 'react-dom';
import defaultAvatarUrl from '../assets/default-avatar.png';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  deleteAvatar,
  fetchAvatarBlob,
  updateNickname,
  uploadAvatar,
} from '../lib/authApi';
import { cn } from '../lib/cn';
import { AppSpinner } from './AppSpinner';

interface UserMenuProps {
  className?: string;
  /** Kept for existing page call sites; the profile UI is now a centered modal. */
  menuPlacement?: 'bottom-end' | 'right-start' | 'right-end';
}

const TRANSLATIONS = {
  zh: {
    account: '账户信息',
    nickname: '昵称',
    editNickname: '编辑昵称',
    confirmNickname: '确定',
    cancelNickname: '取消',
    nicknameFailed: '昵称保存失败，请稍后重试',
    email: '邮箱',
    registered: '注册时间',
    lastLogin: '上次登录',
    signOut: '退出登录',
    menuLabel: '用户菜单',
    changeAvatar: '修改头像',
    resetAvatar: '恢复默认',
    close: '关闭',
    avatarFailed: '头像更新失败，请稍后重试',
    avatarInvalid: '请选择 JPEG、PNG 或 WebP 图片',
  },
  en: {
    account: 'Account',
    nickname: 'Nickname',
    editNickname: 'Edit nickname',
    confirmNickname: 'Confirm',
    cancelNickname: 'Cancel',
    nicknameFailed: 'Could not save nickname. Please try again.',
    email: 'Email',
    registered: 'Registered',
    lastLogin: 'Last sign-in',
    signOut: 'Sign out',
    menuLabel: 'User menu',
    changeAvatar: 'Change avatar',
    resetAvatar: 'Reset',
    close: 'Close',
    avatarFailed: 'Could not update avatar. Please try again.',
    avatarInvalid: 'Choose a JPEG, PNG, or WebP image',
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

async function fileToAvatarJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const maxSide = 512;
  const longest = Math.max(bitmap.width, bitmap.height);
  const scale = longest > maxSide ? maxSide / longest : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('canvas');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.86)
  );
  if (!blob) throw new Error('encode');
  return blob;
}

function UserAvatar({
  size = 'sm',
  className,
  src,
}: {
  size?: 'sm' | 'lg';
  className?: string;
  src?: string;
}) {
  const dim = size === 'lg' ? 'h-20 w-20' : 'h-9 w-9';

  return (
    <img
      src={src || defaultAvatarUrl}
      alt=""
      className={cn(
        'shrink-0 rounded-full border border-cyan-400/40 object-cover shadow-[0_0_12px_rgba(34,211,238,0.12)]',
        dim,
        className
      )}
      draggable={false}
    />
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5">
      <dt className="text-[10px] text-zinc-500">{label}</dt>
      <dd className="mt-0.5 truncate text-sm text-zinc-200" title={value}>
        {value}
      </dd>
    </div>
  );
}

export function UserMenu({ className = '' }: UserMenuProps) {
  const { user, signOut, getAccessToken, setUser } = useAuth();
  const { lang } = useAppLanguage();
  const t = TRANSLATIONS[lang];
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [editingNickname, setEditingNickname] = useState(false);
  const [savingNickname, setSavingNickname] = useState(false);
  const [nicknameError, setNicknameError] = useState('');
  const [avatarSrc, setAvatarSrc] = useState(defaultAvatarUrl);
  const fileRef = useRef<HTMLInputElement>(null);
  const nicknameInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  const close = useCallback(() => setOpen(false), []);

  const applyAvatarBlob = useCallback((blob: Blob | null) => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!blob) {
      setAvatarSrc(defaultAvatarUrl);
      return;
    }
    const url = URL.createObjectURL(blob);
    objectUrlRef.current = url;
    setAvatarSrc(url);
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user?.has_avatar) {
        applyAvatarBlob(null);
        return;
      }
      try {
        const token = await getAccessToken();
        if (!token) return;
        const blob = await fetchAvatarBlob(token);
        if (!cancelled) applyAvatarBlob(blob);
      } catch {
        if (!cancelled) applyAvatarBlob(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.has_avatar, user?.avatar_updated_at, getAccessToken, applyAvatarBlob]);

  const email = user?.email ?? '—';
  const nickname = user?.nickname?.trim() || email;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (editingNickname) {
        setEditingNickname(false);
        setNicknameDraft(nickname);
        setNicknameError('');
        return;
      }
      close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, close, editingNickname, nickname]);

  useEffect(() => {
    if (open) {
      setNicknameDraft(nickname);
      setEditingNickname(false);
      setNicknameError('');
    }
  }, [open, nickname]);

  useEffect(() => {
    if (editingNickname) nicknameInputRef.current?.focus();
  }, [editingNickname]);

  if (!user) return null;

  const cancelNicknameEdit = () => {
    setEditingNickname(false);
    setNicknameDraft(nickname);
    setNicknameError('');
  };

  const handleSaveNickname = async () => {
    const nextName = nicknameDraft.trim() || email;
    if (nextName === nickname) {
      setEditingNickname(false);
      setNicknameDraft(nickname);
      setNicknameError('');
      return;
    }
    setSavingNickname(true);
    setNicknameError('');
    try {
      const token = await getAccessToken();
      if (!token) throw new Error(t.nicknameFailed);
      const next = await updateNickname(token, nextName);
      setUser(next);
      setNicknameDraft(next.nickname?.trim() || next.email);
      setEditingNickname(false);
    } catch (err) {
      setNicknameError(err instanceof Error ? err.message : t.nicknameFailed);
    } finally {
      setSavingNickname(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setOpen(false);
    } finally {
      setSigningOut(false);
    }
  };

  const handlePickAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setAvatarError(t.avatarInvalid);
      return;
    }
    setSavingAvatar(true);
    setAvatarError('');
    try {
      const token = await getAccessToken();
      if (!token) throw new Error(t.avatarFailed);
      const jpeg = await fileToAvatarJpeg(file);
      const next = await uploadAvatar(token, jpeg);
      setUser(next);
      applyAvatarBlob(jpeg);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : t.avatarFailed);
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleResetAvatar = async () => {
    setSavingAvatar(true);
    setAvatarError('');
    try {
      const token = await getAccessToken();
      if (!token) throw new Error(t.avatarFailed);
      const next = await deleteAvatar(token);
      setUser(next);
      applyAvatarBlob(null);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : t.avatarFailed);
    } finally {
      setSavingAvatar(false);
    }
  };

  return (
    <div className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t.menuLabel}
        title={nickname}
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400/60',
          open && 'ring-2 ring-cyan-400/45'
        )}
      >
        <UserAvatar size="sm" src={avatarSrc} />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onMouseDown={(e) => {
                  if (e.target === e.currentTarget) close();
                }}
              >
                <motion.div
                  role="dialog"
                  aria-modal
                  aria-label={t.account}
                  className="w-full max-w-[520px] overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl shadow-black/50"
                  initial={{ opacity: 0, y: 16, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.98 }}
                  transition={{ duration: 0.18 }}
                >
                  <header className="flex h-14 items-center gap-2 border-b border-white/[0.08] px-4">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                      {t.account}
                    </h2>
                    <button
                      type="button"
                      onClick={close}
                      aria-label={t.close}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200"
                    >
                      <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
                    </button>
                  </header>

                  <div className="space-y-4 p-4">
                    <div className="flex flex-col items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-4">
                      <div className="relative">
                        <UserAvatar size="lg" src={avatarSrc} />
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          disabled={savingAvatar}
                          className="absolute -bottom-0.5 -right-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400 text-zinc-950 shadow disabled:opacity-60"
                          aria-label={t.changeAvatar}
                        >
                          {savingAvatar ? (
                            <AppSpinner className="h-3.5 w-3.5" />
                          ) : (
                            <FontAwesomeIcon icon={faCamera} className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      {user.has_avatar ? (
                        <button
                          type="button"
                          onClick={() => void handleResetAvatar()}
                          disabled={savingAvatar}
                          className="flex w-full items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-sm text-zinc-200 transition-colors hover:bg-white/10 disabled:opacity-60"
                        >
                          {t.resetAvatar}
                        </button>
                      ) : null}
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(event) => void handlePickAvatar(event)}
                      />
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] text-zinc-500">{t.nickname}</p>
                          {editingNickname ? (
                            <input
                              ref={nicknameInputRef}
                              type="text"
                              value={nicknameDraft}
                              maxLength={320}
                              disabled={savingNickname}
                              onChange={(event) => setNicknameDraft(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  void handleSaveNickname();
                                }
                              }}
                              className="mt-1 w-full rounded-lg border border-white/10 bg-zinc-950/70 px-3 py-1.5 text-sm text-zinc-100 outline-none focus:border-cyan-400/50 disabled:opacity-60"
                            />
                          ) : (
                            <p className="mt-0.5 truncate text-sm text-zinc-200" title={nickname}>
                              {nickname}
                            </p>
                          )}
                        </div>
                        {editingNickname ? (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={cancelNicknameEdit}
                              disabled={savingNickname}
                              aria-label={t.cancelNickname}
                              title={t.cancelNickname}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200 disabled:opacity-60"
                            >
                              <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSaveNickname()}
                              disabled={savingNickname}
                              aria-label={t.confirmNickname}
                              title={t.confirmNickname}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400 text-zinc-950 transition-opacity hover:opacity-90 disabled:opacity-60"
                            >
                              {savingNickname ? (
                                <AppSpinner className="h-3.5 w-3.5" />
                              ) : (
                                <FontAwesomeIcon icon={faCheck} className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setNicknameDraft(nickname);
                              setNicknameError('');
                              setEditingNickname(true);
                            }}
                            aria-label={t.editNickname}
                            title={t.editNickname}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/5 hover:text-cyan-300"
                          >
                            <FontAwesomeIcon icon={faPen} className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      {nicknameError ? (
                        <p className="mt-2 text-xs text-red-300">{nicknameError}</p>
                      ) : null}
                    </div>

                    <dl className="space-y-2">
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

                    {avatarError ? (
                      <p className="text-xs text-red-300">{avatarError}</p>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      disabled={signingOut}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-sm text-red-300 transition-colors hover:border-red-500/40 hover:bg-red-500/15 disabled:opacity-60"
                    >
                      {signingOut ? (
                        <AppSpinner className="h-3.5 w-3.5" />
                      ) : (
                        <FontAwesomeIcon icon={faRightFromBracket} className="h-3.5 w-3.5" />
                      )}
                      {t.signOut}
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
