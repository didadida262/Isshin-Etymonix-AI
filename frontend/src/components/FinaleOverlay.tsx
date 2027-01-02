import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { motion } from 'framer-motion';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useGameSession } from '../context/GameSessionContext';
import { getScoreGrade } from '../lib/scoreGrade';
import { cn } from '../lib/cn';

const SPARKS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  x: (i % 6) * 16 - 40 + Math.random() * 20,
  delay: i * 0.04,
}));

const COPY = {
  zh: {
    titleStrike: '直击要害 · 终局裁定',
    titleFull: '全量练习 · 终局裁定',
    titleWrong: '错题练习 · 终局裁定',
    scoreRate: '得分率',
    correct: '正确',
    wrong: '错误',
    restart: '重新斩词',
    close: '返回词卡',
  },
  en: {
    titleStrike: 'Strike · Final Verdict',
    titleFull: 'Full Practice · Final Verdict',
    titleWrong: 'Wrong-word Practice · Final Verdict',
    scoreRate: 'Score',
    correct: 'Correct',
    wrong: 'Wrong',
    restart: 'Restart',
    close: 'Back to cards',
  },
} as const;

export function FinaleOverlay({
  onRestart,
  onExitToUnits,
}: {
  /** 本单元重新开始轰炸 */
  onRestart: () => void;
  /** 关闭终局，回到本单元词卡预览 */
  onExitToUnits: () => void;
}) {
  const { lang } = useAppLanguage();
  const t = COPY[lang];
  const { showFinale, correct, wrong, maxRounds, practiceMode } =
    useGameSession();

  if (!showFinale) return null;

  const total = maxRounds;
  const grade = getScoreGrade(correct, total, lang);
  const title =
    practiceMode === 'wrong'
      ? t.titleWrong
      : practiceMode === 'full'
        ? t.titleFull
        : t.titleStrike;
  /** 直击全对后错题池已空，再开一局会误切到全量练习 */
  const strikeCleared = practiceMode === 'strike' && wrong === 0;
  const primaryLabel = strikeCleared ? t.close : t.restart;
  const onPrimary = strikeCleared ? onExitToUnits : onRestart;

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        initial={{ scale: 0.6, opacity: 0, rotateX: 12 }}
        animate={{ scale: 1, opacity: 1, rotateX: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.05 }}
        className={cn(
          'relative w-full max-w-md overflow-hidden rounded-3xl border border-white/15 p-8 text-center shadow-2xl',
          'bg-gradient-to-br',
          grade.glow
        )}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          type="button"
          onClick={onExitToUnits}
          className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/25 text-white/70 transition-colors hover:border-white/30 hover:bg-black/40 hover:text-white"
          title={t.close}
          aria-label={t.close}
        >
          <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
        </button>

        {SPARKS.map((s) => (
          <motion.span
            key={s.id}
            className="pointer-events-none absolute left-1/2 top-1/2 h-1 w-1 rounded-full bg-cyan-300"
            initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
            animate={{
              opacity: [0, 1, 0],
              scale: [0, 1.5, 0],
              x: s.x,
              y: -80 - Math.random() * 60,
            }}
            transition={{ duration: 1.2, delay: 0.3 + s.delay, ease: 'easeOut' }}
          />
        ))}

        <motion.p
          className="text-xs font-medium uppercase tracking-[0.3em] text-white/50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          {title}
        </motion.p>

        <motion.div
          className="relative mx-auto my-6 flex h-36 w-36 items-center justify-center"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.15 }}
        >
          <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
            <motion.circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="url(#scoreGrad)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={326.7}
              initial={{ strokeDashoffset: 326.7 }}
              animate={{ strokeDashoffset: 326.7 * (1 - grade.score / 100) }}
              transition={{ duration: 1.4, delay: 0.35, ease: 'easeOut' }}
            />
            <defs>
              <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#a78bfa" />
              </linearGradient>
            </defs>
          </svg>
          <div>
            <motion.span
              className="font-display text-4xl font-bold text-white"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              {grade.score}
            </motion.span>
            <span className="block text-xs text-white/50">{t.scoreRate}</span>
          </div>
        </motion.div>

        <motion.h2
          className={cn('font-display text-3xl font-bold', grade.color)}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.55 }}
        >
          {grade.label}
        </motion.h2>
        <motion.p
          className="mt-2 text-sm text-zinc-300"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.65 }}
        >
          {grade.subtitle}
        </motion.p>

        <motion.div
          className="mt-6 flex justify-center gap-6 text-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.75 }}
        >
          <span className="text-emerald-300">
            {t.correct} <strong className="text-lg">{correct}</strong>
          </span>
          <span className="text-white/20">|</span>
          <span className="text-rose-300">
            {t.wrong} <strong className="text-lg">{wrong}</strong>
          </span>
        </motion.div>

        <motion.button
          type="button"
          onClick={onPrimary}
          className="mt-8 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-8 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:opacity-90"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9 }}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          {primaryLabel}
        </motion.button>
      </motion.div>
    </motion.div>
  );
}
