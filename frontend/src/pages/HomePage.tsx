import { faBookOpen, faLanguage, faGlobe } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { motion, useReducedMotion } from 'framer-motion';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { SettingsButton } from '../components/SettingsButton';
import { SiteBrand } from '../components/SiteBrand';
import { StatsButton } from '../components/StatsButton';
import { StudyLogButton } from '../components/StudyLogButton';
import { UserMenu } from '../components/UserMenu';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useSettingsModal } from '../context/SettingsModalContext';
import { APP_HEADER_INSET } from '../lib/appChrome';
import { cn } from '../lib/cn';

const TRANSLATIONS = {
  zh: {
    title: 'Isshin 词库',
    weixiaolvName: '韦小绿',
    weixiaolvDesc: '词根体系 · 轰炸记忆',
    ieltsName: '雅思核心词库',
    ieltsDesc: '主题单元 · 单词轰炸',
    enter: '进入',
    lang: 'EN',
  },
  en: {
    title: 'Isshin Libraries',
    weixiaolvName: 'Wei Xiao Lu',
    weixiaolvDesc: 'Root system · Bombard drills',
    ieltsName: 'IELTS Core',
    ieltsDesc: 'Topic units · Word bombard',
    enter: 'Enter',
    lang: '中',
  },
} as const;

interface HomePageProps {
  onOpenWeixiaolv: () => void;
  onOpenIelts: () => void;
}

export function HomePage({ onOpenWeixiaolv, onOpenIelts }: HomePageProps) {
  const { lang, toggleLang } = useAppLanguage();
  const { openSettings } = useSettingsModal();
  const t = TRANSLATIONS[lang];
  const reduceMotion = useReducedMotion();

  return (
    <div className="relative flex h-screen min-h-0 flex-col bg-zinc-950 text-zinc-100">
      <AmbientBackdrop />

      <header className={cn('relative z-20 flex w-full shrink-0 items-center border-b border-white/[0.08] bg-zinc-950/20 py-1.5 backdrop-blur-md md:py-2', APP_HEADER_INSET)}>
        <SiteBrand title={t.title} logoClassName="h-12 w-12 md:h-14 md:w-14" />
      </header>

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1">
        <aside
          className="relative z-30 flex w-14 shrink-0 flex-col items-center border-r border-white/[0.08] bg-zinc-950/40 py-4 backdrop-blur-md md:w-16"
          aria-label="toolbar"
        >
          <div className="mt-auto flex flex-col items-center gap-3 pb-2 md:pb-4">
            <StatsButton />
            <StudyLogButton />
            <SettingsButton onClick={openSettings} />
            <button
              type="button"
              onClick={toggleLang}
              title={lang === 'zh' ? 'Switch to English' : '切换到中文'}
              aria-label={
                lang === 'zh'
                  ? `Switch to English (${t.lang})`
                  : `切换到中文 (${t.lang})`
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300"
            >
              <FontAwesomeIcon icon={faGlobe} className="h-4 w-4 text-cyan-400" />
            </button>
            <UserMenu menuPlacement="right-end" />
          </div>
        </aside>

        <main className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col px-3 py-4 sm:px-5 sm:py-6 md:px-8 md:py-8">
          <div className="mx-auto grid h-full w-full max-w-6xl flex-1 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 md:gap-6 lg:gap-8">
            <LibraryCard
              icon={faLanguage}
              name={t.weixiaolvName}
              desc={t.weixiaolvDesc}
              enterLabel={t.enter}
              onClick={onOpenWeixiaolv}
              accent="violet"
              reduceMotion={!!reduceMotion}
              delay={0}
            />
            <LibraryCard
              icon={faBookOpen}
              name={t.ieltsName}
              desc={t.ieltsDesc}
              enterLabel={t.enter}
              onClick={onOpenIelts}
              accent="cyan"
              reduceMotion={!!reduceMotion}
              delay={0.06}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

function LibraryCard({
  icon,
  name,
  desc,
  enterLabel,
  onClick,
  accent,
  reduceMotion,
  delay,
}: {
  icon: typeof faLanguage;
  name: string;
  desc: string;
  enterLabel: string;
  onClick: () => void;
  accent: 'violet' | 'cyan';
  reduceMotion: boolean;
  delay: number;
}) {
  const isViolet = accent === 'violet';

  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: 'spring',
        stiffness: 320,
        damping: 26,
        delay: reduceMotion ? 0 : delay,
      }}
      whileHover={reduceMotion ? undefined : { y: -8, scale: 1.015 }}
      whileTap={{ scale: 0.985 }}
      className={cn(
        'group relative flex min-h-[280px] w-full flex-col items-center justify-center gap-5 overflow-hidden rounded-3xl border px-8 py-12 text-center outline-none sm:min-h-[320px] md:min-h-0 md:h-full md:gap-6 md:px-10 md:py-14',
        'border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_20px_60px_-30px_rgba(0,0,0,0.8)]',
        'focus-visible:ring-2 focus-visible:ring-cyan-400/50',
        isViolet
          ? 'hover:border-violet-300/45 hover:shadow-[0_0_80px_-20px_rgba(139,92,246,0.55)]'
          : 'hover:border-cyan-300/45 hover:shadow-[0_0_80px_-20px_rgba(34,211,238,0.5)]'
      )}
    >
      {/* 背景层 */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl" aria-hidden>
        <div
          className={cn(
            'absolute inset-0 transition-opacity duration-700',
            isViolet
              ? 'bg-[radial-gradient(ellipse_120%_90%_at_20%_10%,rgba(124,58,237,0.45),transparent_55%),radial-gradient(ellipse_100%_80%_at_90%_90%,rgba(6,182,212,0.28),transparent_50%),linear-gradient(160deg,#1a1028_0%,#09090b_45%,#0a1620_100%)]'
              : 'bg-[radial-gradient(ellipse_120%_90%_at_80%_10%,rgba(6,182,212,0.42),transparent_55%),radial-gradient(ellipse_100%_80%_at_10%_90%,rgba(124,58,237,0.3),transparent_50%),linear-gradient(200deg,#06141c_0%,#09090b_45%,#14101f_100%)]'
          )}
        />

        {/* 慢漂移光斑 */}
        {!reduceMotion && (
          <>
            <motion.div
              className={cn(
                'absolute h-[55%] w-[55%] rounded-full blur-3xl',
                isViolet ? 'bg-violet-500/35' : 'bg-cyan-400/30'
              )}
              style={{ top: '-10%', left: isViolet ? '-8%' : '55%' }}
              animate={{
                x: [0, 28, -12, 0],
                y: [0, 18, -10, 0],
                scale: [1, 1.12, 0.94, 1],
              }}
              transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className={cn(
                'absolute h-[50%] w-[50%] rounded-full blur-3xl',
                isViolet ? 'bg-cyan-400/25' : 'bg-violet-500/28'
              )}
              style={{ bottom: '-12%', right: isViolet ? '-6%' : '50%' }}
              animate={{
                x: [0, -22, 16, 0],
                y: [0, -14, 20, 0],
                scale: [1, 0.9, 1.1, 1],
              }}
              transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
            />
          </>
        )}

        {/* 斜向高光 */}
        <div
          className={cn(
            'absolute inset-0 opacity-70',
            isViolet
              ? 'bg-[linear-gradient(145deg,rgba(255,255,255,0.1)_0%,transparent_36%,transparent_64%,rgba(34,211,238,0.08)_100%)]'
              : 'bg-[linear-gradient(215deg,rgba(255,255,255,0.1)_0%,transparent_36%,transparent_64%,rgba(139,92,246,0.1)_100%)]'
          )}
        />

        {/* 微网格 */}
        <div
          className="absolute inset-0 opacity-[0.28] mix-blend-overlay"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)`,
            backgroundSize: '22px 22px',
          }}
        />

        {/* 底边霓虹 */}
        <div
          className={cn(
            'absolute inset-x-8 bottom-0 h-px bg-gradient-to-r from-transparent to-transparent transition-all duration-500',
            isViolet
              ? 'via-violet-400/50 group-hover:via-cyan-300/70'
              : 'via-cyan-400/50 group-hover:via-violet-300/70'
          )}
        />

        {/* hover 扫光 */}
        <div className="absolute inset-0 opacity-0 bg-[length:220%_100%] bg-[linear-gradient(105deg,transparent_38%,rgba(255,255,255,0.2)_50%,transparent_62%)] group-hover:animate-sheen-sweep-once" />

        {/* 外环微光 */}
        <div
          className={cn(
            'absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100',
            isViolet
              ? 'shadow-[inset_0_0_60px_rgba(139,92,246,0.18)]'
              : 'shadow-[inset_0_0_60px_rgba(34,211,238,0.16)]'
          )}
        />
      </div>

      {/* 内容 */}
      <motion.span
        className={cn(
          'relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border backdrop-blur-sm md:h-20 md:w-20',
          isViolet
            ? 'border-violet-300/30 bg-violet-500/15 text-violet-200 group-hover:border-cyan-300/40 group-hover:text-cyan-100'
            : 'border-cyan-300/30 bg-cyan-500/15 text-cyan-200 group-hover:border-violet-300/40 group-hover:text-violet-100'
        )}
        whileHover={reduceMotion ? undefined : { rotate: [0, -8, 8, 0], scale: 1.06 }}
        transition={{ type: 'spring', stiffness: 400, damping: 16 }}
      >
        <FontAwesomeIcon icon={icon} className="h-7 w-7 md:h-8 md:w-8" />
      </motion.span>

      <span className="relative z-10 font-display text-3xl font-semibold tracking-tight text-white drop-shadow-[0_0_24px_rgba(255,255,255,0.12)] sm:text-4xl md:text-5xl">
        {name}
      </span>

      <span className="relative z-10 max-w-xs text-sm text-zinc-400 transition-colors group-hover:text-zinc-200 md:text-base">
        {desc}
      </span>

      <span
        className={cn(
          'relative z-10 mt-2 inline-flex items-center rounded-full border px-5 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] transition-all duration-300 md:mt-3 md:text-[11px]',
          isViolet
            ? 'border-violet-300/35 bg-violet-500/10 text-violet-100 group-hover:border-cyan-300/45 group-hover:bg-cyan-500/10 group-hover:text-cyan-50'
            : 'border-cyan-300/35 bg-cyan-500/10 text-cyan-100 group-hover:border-violet-300/45 group-hover:bg-violet-500/10 group-hover:text-violet-50'
        )}
      >
        {enterLabel}
      </span>
    </motion.button>
  );
}
