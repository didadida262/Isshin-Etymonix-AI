import { faChartColumn } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { useAppLanguage } from '../context/AppLanguageContext';
import { StatsHistoryModal } from './StatsHistoryModal';

interface StatsButtonProps {
  className?: string;
}

export function StatsButton({ className = '' }: StatsButtonProps) {
  const { lang } = useAppLanguage();
  const [open, setOpen] = useState(false);
  const label = lang === 'zh' ? '月度统计' : 'Monthly stats';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={label}
        aria-label={label}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:border-cyan-500/30 hover:bg-white/10 hover:text-cyan-300 ${className}`}
      >
        <FontAwesomeIcon icon={faChartColumn} className="h-4 w-4" />
      </button>
      <StatsHistoryModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
