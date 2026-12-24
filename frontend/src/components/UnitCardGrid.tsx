import type { UnitCompletionTier } from '../lib/studyApi';
import { cn } from '../lib/cn';

/** 单元卡片格子底纹，完成态跟随绿/金强调色 */
export function UnitCardGrid({
  locked = false,
  tier = 'none',
}: {
  locked?: boolean;
  tier?: UnitCompletionTier;
}) {
  return (
    <span
      className={cn(
        'unit-card-grid',
        locked
          ? 'unit-card-grid--locked'
          : tier === 'full'
            ? 'unit-card-grid--full'
            : tier === 'sprint'
              ? 'unit-card-grid--sprint'
              : null
      )}
      aria-hidden
    />
  );
}
