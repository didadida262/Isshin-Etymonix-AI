import { useReducedMotion } from 'framer-motion';
import { useCallback, useRef, useState, type PointerEvent } from 'react';
import { cn } from '../lib/cn';

interface TiltLogoProps {
  src: string;
  alt: string;
  className?: string;
  /** 无 className 时用固定高度（px） */
  size?: number;
  /** 最大倾斜角度 */
  maxTilt?: number;
}

/**
 * 图二风格：方卡 + 指针跟随 3D 倾斜 + 高光扫过
 */
export function TiltLogo({
  src,
  alt,
  className,
  size = 48,
  maxTilt = 14,
}: TiltLogoProps) {
  const reduceMotion = useReducedMotion();
  const frameRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (reduceMotion) return;
      const el = frameRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      setTilt({
        rx: (0.5 - py) * 2 * maxTilt,
        ry: (px - 0.5) * 2 * maxTilt,
        gx: px * 100,
        gy: py * 100,
        active: true,
      });
    },
    [maxTilt, reduceMotion]
  );

  const reset = useCallback(() => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  }, []);

  return (
    <div className="shrink-0 [perspective:640px]">
      <div
        ref={frameRef}
        onPointerMove={onPointerMove}
        onPointerLeave={reset}
        onPointerCancel={reset}
        className={cn(
          'relative touch-none overflow-hidden rounded-[0.65rem]',
          'border border-white/[0.08]',
          '[transform-style:preserve-3d] will-change-transform',
          'transition-transform duration-200 ease-out',
          !reduceMotion && tilt.active && 'duration-75'
        )}
        style={{
          transform: reduceMotion
            ? undefined
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(${tilt.active ? 10 : 0}px)`,
        }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className={cn(
            'logo-feather relative z-0 block rounded-[0.65rem] object-contain select-none',
            className
          )}
          style={className ? undefined : { height: size, width: 'auto' }}
        />


        {!reduceMotion ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-20 rounded-[0.65rem] transition-opacity duration-200"
            style={{
              opacity: tilt.active ? 1 : 0,
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.32) 0%, rgba(34,211,238,0.1) 26%, transparent 58%)`,
              mixBlendMode: 'soft-light',
            }}
          />
        ) : null}

        {!reduceMotion ? (
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-1.5 left-1/2 z-[-1] h-2.5 w-[78%] -translate-x-1/2 rounded-full bg-cyan-400/20 blur-md transition-opacity duration-200"
            style={{
              opacity: tilt.active ? 0.5 : 0.15,
              transform: `translateX(calc(-50% + ${tilt.ry * 0.55}px))`,
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
