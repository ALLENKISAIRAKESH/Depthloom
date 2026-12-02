import type { PointerFieldState } from "../renderer/types";

export function createPointerFieldState(): PointerFieldState {
  return {
    x: -1000,
    y: -1000,
    parallaxX: 0,
    parallaxY: 0,
    targetParallaxX: 0,
    targetParallaxY: 0,
    energy: 0,
    active: false,
  };
}

/**
 * Update target pointer coordinates and normalized center-relative parallax [-1..1].
 */
export function updatePointerTarget(
  state: PointerFieldState,
  x: number,
  y: number,
  boundsWidth: number,
  boundsHeight: number,
): void {
  const safeW = Math.max(1, boundsWidth);
  const safeH = Math.max(1, boundsHeight);
  state.x = x;
  state.y = y;
  state.active = true;
  state.targetParallaxX = Math.min(1, Math.max(-1, (x / safeW - 0.5) * 2));
  state.targetParallaxY = Math.min(1, Math.max(-1, (y / safeH - 0.5) * 2));
}

export function releasePointerTarget(state: PointerFieldState): void {
  state.active = false;
  state.targetParallaxX = 0;
  state.targetParallaxY = 0;
}

/**
 * Advance spring-damped parallax and energy smoothly; returns true while motion continues.
 */
export function stepPointerField(state: PointerFieldState, dtSeconds: number): boolean {
  const clampedDt = Math.min(0.05, Math.max(0.001, dtSeconds));
  const lerpFactor = 1 - Math.exp(-10 * clampedDt);

  state.parallaxX += (state.targetParallaxX - state.parallaxX) * lerpFactor;
  state.parallaxY += (state.targetParallaxY - state.parallaxY) * lerpFactor;

  const targetEnergy = state.active ? 1 : 0;
  const energyRate = state.active ? 14 : 6;
  const energyFactor = 1 - Math.exp(-energyRate * clampedDt);
  state.energy += (targetEnergy - state.energy) * energyFactor;

  if (!state.active) {
    if (Math.abs(state.parallaxX) < 0.002) state.parallaxX = 0;
    if (Math.abs(state.parallaxY) < 0.002) state.parallaxY = 0;
    if (state.energy < 0.004) state.energy = 0;
  }

  return (
    state.active ||
    state.energy > 0.004 ||
    Math.abs(state.parallaxX) > 0.002 ||
    Math.abs(state.parallaxY) > 0.002
  );
}
