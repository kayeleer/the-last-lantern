import { useEffect, useRef, useState } from 'react';

export interface AnimatedNumberOptions {
  durationMs?: number;
  disabled?: boolean;
  fromInitial?: number;
}

export function useAnimatedNumber(target: number, options: AnimatedNumberOptions = {}): number {
  const { durationMs = 240, disabled = false, fromInitial } = options;
  const safeTarget = Number.isFinite(target) ? target : 0;
  const safeFrom =
    !disabled && fromInitial !== undefined && Number.isFinite(fromInitial) ? fromInitial : safeTarget;
  const [shown, setShown] = useState<number>(safeFrom);
  const shownRef = useRef<number>(safeFrom);

  useEffect(() => {
    if (disabled || durationMs <= 0 || !Number.isFinite(target) || shownRef.current === safeTarget) {
      shownRef.current = safeTarget;
      setShown(safeTarget);
      return;
    }
    const from = shownRef.current;
    const delta = safeTarget - from;
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / durationMs));
      const eased = 1 - (1 - progress) ** 3;
      const next = progress >= 1 ? safeTarget : Math.round(from + delta * eased);
      if (next !== shownRef.current) {
        shownRef.current = next;
        setShown(next);
      }
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, safeTarget, durationMs, disabled]);

  return disabled ? safeTarget : shown;
}
