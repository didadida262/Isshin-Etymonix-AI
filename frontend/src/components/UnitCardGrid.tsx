import type { UnitCompletionTier } from '../lib/studyApi';
import { cn } from '../lib/cn';

/** 仅完成高亮（一次全量绿 / 多次全量金）时显示格子底纹 */
export function UnitCardGrid({
  tier = 'none',
}: {
  tier?: UnitCompletionTier;
}) {
  if (tier === 'none') return null;

  return (
    <>
      <span
        className={cn(
          'unit-card-grid',
          tier === 'full' ? 'unit-card-grid--full' : 'unit-card-grid--sprint'
        )}
        aria-hidden
      />
      {tier === 'full' ? <span className="unit-card-sheen--full" aria-hidden /> : null}
    </>
  );
}
