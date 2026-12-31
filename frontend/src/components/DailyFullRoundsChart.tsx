import { motion, useReducedMotion } from 'framer-motion';
import { useId, useMemo, useState } from 'react';
import { useAppLanguage } from '../context/AppLanguageContext';
import type { MonthDayCountDto } from '../lib/studyApi';

interface DailyFullRoundsChartProps {
  days: MonthDayCountDto[];
}

const COPY = {
  zh: {
    title: '每日全量练习',
    unit: '次',
    empty: '这个月还没有全量练习。',
    peak: (day: number, count: number) => `峰值 ${day}日 · ${count}次`,
  },
  en: {
    title: 'Daily full rounds',
    unit: '',
    empty: 'No full practice rounds this month.',
    peak: (day: number, count: number) => `Peak ${day} · ${count}`,
  },
} as const;

const WIDTH = 640;
const HEIGHT = 228;
const PAD = { top: 20, right: 16, bottom: 34, left: 34 };

function niceMax(value: number): number {
  if (value <= 2) return 2;
  if (value <= 4) return 4;
  if (value <= 6) return 6;
  return Math.ceil(value / 2) * 2;
}

export function DailyFullRoundsChart({ days }: DailyFullRoundsChartProps) {
  const { lang } = useAppLanguage();
  const t = COPY[lang];
  const reduceMotion = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);

  const chart = useMemo(() => {
    const series = days.length > 0 ? days : [];
    const counts = series.map((item) => item.full_rounds);
    const peakCount = Math.max(0, ...counts);
    const peakIndex = peakCount > 0 ? counts.lastIndexOf(peakCount) : -1;
    const maxCount = niceMax(peakCount);
    const innerW = WIDTH - PAD.left - PAD.right;
    const innerH = HEIGHT - PAD.top - PAD.bottom;
    const points = series.map((item, index) => {
      const x =
        series.length <= 1
          ? PAD.left + innerW / 2
          : PAD.left + (index / (series.length - 1)) * innerW;
      const y = PAD.top + innerH - (item.full_rounds / maxCount) * innerH;
      return { ...item, x, y };
    });
    const line = points
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' ');
    const area =
      points.length === 0
        ? ''
        : `${line} L ${points[points.length - 1].x} ${PAD.top + innerH} L ${points[0].x} ${PAD.top + innerH} Z`;
    const ticks = [0, 0.5, 1].map((ratio) => ({
      value: Math.round(maxCount * ratio),
      y: PAD.top + innerH - ratio * innerH,
    }));
    const labelEvery = series.length > 20 ? 5 : series.length > 10 ? 2 : 1;
    return {
      series,
      points,
      line,
      area,
      ticks,
      maxCount,
      innerH,
      labelEvery,
      peakCount,
      peakIndex,
    };
  }, [days]);

  const active = hover != null ? chart.points[hover] : null;
  const hasAny = chart.peakCount > 0;
  const peak = chart.peakIndex >= 0 ? chart.points[chart.peakIndex] : null;

  const shouldLabel = (day: number, lastDay: number) => {
    if (day === 1 || day === lastDay) return true;
    if (day % chart.labelEvery !== 0) return false;
    return lastDay - day > 1;
  };

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-cyan-400/20 bg-[radial-gradient(120%_90%_at_8%_0%,rgba(34,211,238,0.16),transparent_48%),radial-gradient(80%_70%_at_100%_100%,rgba(167,139,250,0.12),transparent_42%),linear-gradient(180deg,rgba(7,16,26,0.95),rgba(8,8,12,0.98))] p-3 shadow-[0_0_32px_rgba(34,211,238,0.12)]">
      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <div className="text-xs font-medium tracking-wide text-cyan-100/85">
          {t.title}
        </div>
        <div className="text-[11px] tabular-nums text-cyan-200/90">
          {active
            ? `${active.date} · ${active.full_rounds}${t.unit ? ` ${t.unit}` : ''}`
            : peak
              ? t.peak(peak.day, peak.full_rounds)
              : null}
        </div>
      </div>

      {!hasAny ? (
        <div className="flex h-[180px] items-center justify-center text-sm text-zinc-500">
          {t.empty}
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-[208px] w-full"
          role="img"
          aria-label={t.title}
          onMouseLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id={`${uid}-line`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="55%" stopColor="#67e8f9" />
              <stop offset="100%" stopColor="#c4b5fd" />
            </linearGradient>
            <linearGradient id={`${uid}-area`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(34,211,238,0.42)" />
              <stop offset="55%" stopColor="rgba(34,211,238,0.12)" />
              <stop offset="100%" stopColor="rgba(34,211,238,0)" />
            </linearGradient>
            <filter
              id={`${uid}-glow`}
              x="-20%"
              y="-40%"
              width="140%"
              height="180%"
            >
              <feGaussianBlur stdDeviation="3.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {chart.ticks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={tick.y}
                y2={tick.y}
                stroke="rgba(255,255,255,0.07)"
              />
              <text
                x={PAD.left - 8}
                y={tick.y + 3}
                textAnchor="end"
                fill="rgba(161,161,170,0.9)"
                fontSize="10"
              >
                {tick.value}
              </text>
            </g>
          ))}

          <motion.path
            d={chart.area}
            fill={`url(#${uid}-area)`}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.18 }}
          />
          <motion.path
            d={chart.line}
            fill="none"
            stroke={`url(#${uid}-line)`}
            strokeWidth="2.8"
            strokeLinejoin="round"
            strokeLinecap="round"
            filter={`url(#${uid}-glow)`}
            initial={reduceMotion ? false : { pathLength: 0, opacity: 0.35 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
          />

          {chart.points.map((point, index) => {
            const isPeak = index === chart.peakIndex;
            const isHover = hover === index;
            return (
              <g key={point.date}>
                {shouldLabel(point.day, chart.series.length) ? (
                  <text
                    x={point.x}
                    y={HEIGHT - 10}
                    textAnchor="middle"
                    fill="rgba(161,161,170,0.92)"
                    fontSize="10"
                  >
                    {point.day}
                  </text>
                ) : null}
                {point.full_rounds > 0 ? (
                  <>
                    {isPeak ? (
                      <motion.circle
                        cx={point.x}
                        cy={point.y}
                        r="8"
                        fill="rgba(251,191,36,0.16)"
                        animate={
                          reduceMotion
                            ? undefined
                            : { r: [7, 10, 7], opacity: [0.7, 0.2, 0.7] }
                        }
                        transition={{ duration: 2.2, repeat: Infinity }}
                      />
                    ) : null}
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={isHover ? 4.8 : isPeak ? 4.1 : 3.2}
                      fill={isPeak ? '#fff7ed' : '#ecfeff'}
                      stroke={isPeak ? '#fbbf24' : '#22d3ee'}
                      strokeWidth="1.7"
                    />
                  </>
                ) : null}
                <rect
                  x={point.x - 9}
                  y={PAD.top}
                  width="18"
                  height={chart.innerH}
                  fill="transparent"
                  onMouseEnter={() => setHover(index)}
                  onClick={() => setHover(index)}
                />
              </g>
            );
          })}

          {active ? (
            <g>
              <line
                x1={active.x}
                x2={active.x}
                y1={PAD.top}
                y2={PAD.top + chart.innerH}
                stroke="rgba(103,232,249,0.38)"
                strokeDasharray="3 4"
              />
              <circle
                cx={active.x}
                cy={active.y}
                r="7"
                fill="rgba(34,211,238,0.16)"
              />
            </g>
          ) : null}
        </svg>
      )}
    </div>
  );
}
