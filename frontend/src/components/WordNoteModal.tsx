import { faPen, faSpinner, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppLanguage } from '../context/AppLanguageContext';
import { cn } from '../lib/cn';

const COPY = {
  zh: {
    title: '我的理解',
    hint: '只作为个人笔记保存，不参与任何评判。',
    official: '标准释义',
    placeholder: '写下你自己对这个词的理解…',
    save: '保存',
    saving: '保存中…',
    cancel: '取消',
    close: '关闭',
    saveFailed: '保存失败，请稍后重试',
  },
  en: {
    title: 'My understanding',
    hint: 'Saved as a personal note only. It is never used for grading.',
    official: 'Definition',
    placeholder: 'Write your own understanding of this word…',
    save: 'Save',
    saving: 'Saving…',
    cancel: 'Cancel',
    close: 'Close',
    saveFailed: 'Could not save. Please try again.',
  },
} as const;

const MAX_LEN = 4000;

interface WordNoteModalProps {
  open: boolean;
  word: string;
  definition: string;
  initialExplanation: string;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (explanation: string) => void;
}

export function WordNoteModal({
  open,
  word,
  definition,
  initialExplanation,
  saving,
  error,
  onClose,
  onSave,
}: WordNoteModalProps) {
  const { lang } = useAppLanguage();
  const t = COPY[lang];
  const [draft, setDraft] = useState(initialExplanation);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (open) setDraft(initialExplanation);
  }, [open, initialExplanation, word]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => areaRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, [open, word]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  const handleSave = useCallback(() => {
    if (saving) return;
    onSave(draft);
  }, [draft, onSave, saving]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="word-note-modal"
          className="fixed inset-0 z-[90] flex items-end justify-center p-4 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            className="absolute inset-0 bg-zinc-950/75 backdrop-blur-sm"
            aria-label={t.close}
            onClick={() => {
              if (!saving) onClose();
            }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="word-note-title"
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#070d14] shadow-[0_0_40px_rgba(0,242,255,0.12)]"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-start gap-3 border-b border-white/10 px-4 py-3.5 sm:px-5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/10 text-cyan-300">
                <FontAwesomeIcon icon={faPen} className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id="word-note-title"
                  className="font-display text-base font-semibold text-cyan-50"
                >
                  {t.title}
                </h2>
                <p className="mt-0.5 truncate text-sm text-cyan-200/80">{word}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                  {t.hint}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200 disabled:opacity-40"
                aria-label={t.close}
              >
                <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 px-4 py-4 sm:px-5">
              {definition ? (
                <div>
                  <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                    {t.official}
                  </p>
                  <p className="max-h-24 overflow-y-auto text-xs leading-relaxed text-zinc-400">
                    {definition}
                  </p>
                </div>
              ) : null}

              <textarea
                ref={areaRef}
                value={draft}
                maxLength={MAX_LEN}
                rows={6}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t.placeholder}
                className="w-full resize-none rounded-xl border border-white/10 bg-zinc-950/80 px-3 py-2.5 text-sm leading-relaxed text-zinc-100 outline-none ring-cyan-400/0 transition placeholder:text-zinc-600 focus:border-cyan-400/40 focus:ring-2 focus:ring-cyan-400/20"
              />
              <div className="flex items-center justify-between text-[11px] text-zinc-600">
                <span className={cn(error && 'text-rose-400')}>
                  {error || `${draft.trim().length}/${MAX_LEN}`}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-white/10 px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-lg border border-white/10 px-3.5 py-2 text-sm text-zinc-300 transition hover:bg-white/5 disabled:opacity-40"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-500/25 disabled:opacity-50"
              >
                {saving ? (
                  <FontAwesomeIcon icon={faSpinner} className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                {saving ? t.saving : t.save}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
