import { faArrowLeft, faGlobe } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { SettingsButton } from '../components/SettingsButton';
import { SiteBrand } from '../components/SiteBrand';
import { UnitsGridLoading } from '../components/UnitsGridLoading';
import { UserMenu } from '../components/UserMenu';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import { useSettingsModal } from '../context/SettingsModalContext';
import { ieltsChapterTitle } from '../data/ieltsChapters';
import { fetchUnitDetail, type ContentWordDto } from '../lib/contentApi';
import { cn } from '../lib/cn';

const TRANSLATIONS = {
  zh: {
    back: '返回单元',
    empty: '该单元暂无词汇',
    lang: 'EN',
  },
  en: {
    back: 'Back to units',
    empty: 'No words in this unit',
    lang: '中',
  },
} as const;

interface IeltsWordsPageProps {
  unitNo: number;
  onBack: () => void;
}

export function IeltsWordsPage({ unitNo, onBack }: IeltsWordsPageProps) {
  const { lang, toggleLang } = useAppLanguage();
  const { openSettings } = useSettingsModal();
  const { getAccessToken } = useAuth();
  const t = TRANSLATIONS[lang];
  const reduceMotion = useReducedMotion();

  const [title, setTitle] = useState(ieltsChapterTitle(unitNo));
  const [words, setWords] = useState<ContentWordDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setTitle(ieltsChapterTitle(unitNo));
    setWords([]);
    void (async () => {
      setLoading(true);
      try {
        const token = await getAccessToken();
        if (!token || !mounted) return;
        const detail = await fetchUnitDetail(token, unitNo, 'ielts');
        if (!mounted) return;
        if (!detail) {
          setWords([]);
          return;
        }
        setTitle(detail.title || ieltsChapterTitle(unitNo));
        setWords(
          detail.has_roots === false
            ? detail.words
            : detail.roots.flatMap((r) => r.words)
        );
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [unitNo, getAccessToken]);

  return (
    <div className="relative flex h-screen min-h-0 flex-col bg-zinc-950 text-zinc-100">
      <AmbientBackdrop />

      <header className="relative z-20 flex w-full shrink-0 items-center border-b border-white/[0.08] bg-zinc-950/20 px-4 py-3 backdrop-blur-md md:px-6 md:py-4">
        <SiteBrand title={title} logoClassName="h-11 w-auto md:h-12" />
      </header>

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1">
        <aside
          className="relative z-30 flex w-14 shrink-0 flex-col items-center border-r border-white/[0.08] bg-zinc-950/40 py-4 backdrop-blur-md md:w-16"
          aria-label="toolbar"
        >
          <div className="mt-auto flex flex-col items-center gap-3 pb-2 md:pb-4">
            <UserMenu menuPlacement="right-end" />
            <SettingsButton onClick={openSettings} />
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300"
            >
              <FontAwesomeIcon icon={faGlobe} className="h-4 w-4 text-cyan-400" />
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300"
              title={t.back}
              aria-label={t.back}
            >
              <FontAwesomeIcon icon={faArrowLeft} className="h-4 w-4" />
            </button>
          </div>
        </aside>

        <main className="relative z-10 min-h-0 min-w-0 flex-1 overflow-y-auto px-3 py-4 sm:px-4 sm:py-5 md:px-6">
          {loading ? (
            <UnitsGridLoading />
          ) : words.length === 0 ? (
            <p className="py-16 text-center text-sm text-zinc-500">{t.empty}</p>
          ) : (
            <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 md:grid-cols-4 lg:grid-cols-5">
              {words.map((w, index) => (
                <motion.li
                  key={`${w.word}-${index}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduceMotion ? 0 : Math.min(index * 0.008, 0.4) }}
                  className="min-w-0"
                >
                  <div
                    className={cn(
                      'group relative flex min-h-[72px] flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border px-2.5 py-3 text-center',
                      'border-white/15 bg-white/[0.02] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
                      'hover:border-cyan-400/35'
                    )}
                  >
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-br from-violet-700/15 via-zinc-900/85 to-cyan-700/15 opacity-80 group-hover:opacity-100"
                      aria-hidden
                    />
                    <span className="relative z-10 font-display text-sm font-semibold text-zinc-100 break-words">
                      {w.word}
                    </span>
                    {w.definition ? (
                      <span className="relative z-10 text-[10px] leading-snug text-zinc-400">
                        {w.definition}
                      </span>
                    ) : null}
                  </div>
                </motion.li>
              ))}
            </ul>
          )}
        </main>
      </div>
    </div>
  );
}
