export interface AnimationController {
  start: () => void;
  stop: () => void;
  isRunning: () => boolean;
}

/**
 * Single-owner requestAnimationFrame loop controller.
 * Prevents duplicate loops and cancels cleanly when stopped or unmounted.
 */
export function createAnimationController(
  onFrame: (nowMs: number, dtSeconds: number) => boolean,
): AnimationController {
  let rafId: number | null = null;
  let lastMs = 0;

  const tick = (nowMs: number) => {
    const dt = lastMs > 0 ? (nowMs - lastMs) / 1000 : 1 / 60;
    lastMs = nowMs;
    const shouldContinue = onFrame(nowMs, dt);
    if (shouldContinue && rafId !== null) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      lastMs = 0;
    }
  };

  return {
    start() {
      if (rafId !== null) return;
      lastMs = performance.now();
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastMs = 0;
    },
    isRunning() {
      return rafId !== null;
    },
  };
}
