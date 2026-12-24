import type { UnitCompletionTier } from './studyApi';

/** iOS `NeonCard` 同款：深色底 + 单层描边 + 格子底纹，完成态才加绿/金渐变。 */
export function unitCardShellClass(opts: {
  locked?: boolean;
  tier?: UnitCompletionTier;
  selected?: boolean;
}): string {
  if (opts.locked) {
    return 'cursor-not-allowed border-[rgba(115,115,122,0.35)] bg-gradient-to-b from-[rgba(38,41,46,0.95)] to-[rgba(23,23,28,0.98)] opacity-[0.85]';
  }
  if (opts.selected) {
    return 'border-cyan-400/60 bg-[rgba(15,18,23,0.92)] shadow-[0_0_14px_rgba(34,211,238,0.28)] hover:border-cyan-300/75';
  }
  if (opts.tier === 'full') {
    return 'border-[rgba(250,199,64,0.70)] bg-gradient-to-b from-[rgba(46,31,10,0.96)] to-[#0a0d0f] shadow-[0_0_14px_rgba(250,199,64,0.42)] hover:border-[rgba(250,199,64,0.88)]';
  }
  if (opts.tier === 'sprint') {
    return 'border-[rgba(64,242,166,0.50)] bg-gradient-to-b from-[rgba(10,36,26,0.95)] to-[#0a0d0f] shadow-[0_0_10px_rgba(64,242,166,0.28)] hover:border-[rgba(64,242,166,0.70)]';
  }
  return 'border-white/[0.14] bg-[rgba(15,18,23,0.92)] hover:border-white/25';
}

export function unitCardAccentClass(
  tier: UnitCompletionTier,
  selected = false
): string {
  if (selected) return 'text-cyan-300';
  if (tier === 'full') return 'text-[rgb(250,199,64)]';
  if (tier === 'sprint') return 'text-[rgb(64,242,166)]';
  return 'text-zinc-400';
}

export function unitCardTitleClass(
  tier: UnitCompletionTier,
  locked = false,
  selected = false
): string {
  if (locked) return 'text-zinc-400';
  if (selected) return 'text-white';
  if (tier === 'full') return 'text-[rgb(255,245,224)]';
  if (tier === 'sprint') return 'text-[rgb(224,250,237)]';
  return 'text-zinc-100';
}
