import { useEffect, useRef } from 'react';

interface UseAutoScrollOptions {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isPlaying: boolean;
  speedPxPerSec: number;
  invertedVertical?: boolean;
  onReachEnd?: () => void;
}

/**
 * Smooth 60fps requestAnimationFrame auto-scroller.
 * Tracks sub-pixel accumulation so slow speeds remain silky smooth.
 */
export function useAutoScroll({
  containerRef,
  isPlaying,
  speedPxPerSec,
  invertedVertical = false,
  onReachEnd,
}: UseAutoScrollOptions) {
  const speedRef = useRef(speedPxPerSec);
  const invertedRef = useRef(invertedVertical);
  const onReachEndRef = useRef(onReachEnd);

  speedRef.current = speedPxPerSec;
  invertedRef.current = invertedVertical;
  onReachEndRef.current = onReachEnd;

  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastTime = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const el = containerRef.current;
      if (!el) return;

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const delta = speedRef.current * dt + carry;
      const wholePx = Math.trunc(delta);
      carry = delta - wholePx;

      if (wholePx !== 0) {
        const direction = invertedRef.current ? -1 : 1;
        const maxScroll = el.scrollHeight - el.clientHeight;
        const nextTop = el.scrollTop + wholePx * direction;

        if (!invertedRef.current && nextTop >= maxScroll - 1) {
          el.scrollTop = maxScroll;
          onReachEndRef.current?.();
          return;
        }
        if (invertedRef.current && nextTop <= 1) {
          el.scrollTop = 0;
          onReachEndRef.current?.();
          return;
        }

        el.scrollTop = nextTop;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, containerRef]);
}
