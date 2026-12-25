import { faClockRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { useAppLanguage } from '../context/AppLanguageContext';
import { StudyLogModal } from './StudyLogModal';

interface StudyLogButtonProps {
  className?: string;
}

export function StudyLogButton({ className = '' }: StudyLogButtonProps) {
  const { lang } = useAppLanguage();
  const [open, setOpen] = useState(false);
  const label = lang === 'zh' ? '挑战记录' : 'Challenge log';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={label}
        aria-label={label}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300 ${className}`}
      >
        <FontAwesomeIcon icon={faClockRotateLeft} className="h-4 w-4" />
      </button>
      <StudyLogModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
