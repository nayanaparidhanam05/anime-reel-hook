/**
 * Deterministic seeded PRNG (Mulberry32) and pure frame-driven math / spring utilities.
 * ZERO Math.random(), THREE.Clock, requestAnimationFrame, or useFrame().
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp01(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInCubic(t: number): number {
  const u = clamp01(t);
  return u * u * u;
}

export function easeInOutCubic(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function easeOutBack(t: number, overshoot = 1.70158): number {
  const u = clamp01(t) - 1;
  return 1 + (overshoot + 1) * u * u * u + overshoot * u * u;
}

/**
 * Deterministic damped impulse spring triggered at `impactFrame`.
 * Peaks downward/positive shortly after contact and rings down cleanly to 0.
 */
export function impactSpring(
  frame: number,
  impactFrame: number,
  amplitude = 0.16,
  decay = 0.24,
  freq = 0.72,
): number {
  const d = frame - impactFrame;
  if (d < 0 || d > 42) return 0;
  return Math.sin(d * freq) * Math.exp(-d * decay) * amplitude;
}

/** Sum multiple non-overlapping or overlapping reactive impacts. */
export function sumImpacts(
  frame: number,
  events: Array<{at: number; amp: number; decay?: number; freq?: number}>,
): number {
  let total = 0;
  for (const e of events) {
    total += impactSpring(frame, e.at, e.amp, e.decay ?? 0.24, e.freq ?? 0.72);
  }
  return total;
}

/**
 * One-shot downward dip then smooth spring return (no negative bounce above resting rim).
 */
export function pressDip(
  frame: number,
  hitFrame: number,
  depth = 0.14,
  decay = 0.22,
  freq = 0.62,
): number {
  const d = frame - hitFrame;
  if (d < 0 || d > 40) return 0;
  const punch = Math.sin(Math.min(Math.PI, d * 0.48)) * Math.exp(-d * 0.14);
  const ring = Math.sin(d * freq) * Math.exp(-d * decay) * 0.35;
  return (punch + ring) * depth;
}

/** Deterministic blink envelope: returns 0 (open) -> 1 (closed) -> 0. */
export function blinkAtFrame(frame: number, blinkFrames: number[], duration = 5): number {
  let maxBlink = 0;
  for (const bf of blinkFrames) {
    const d = frame - bf;
    if (d >= 0 && d <= duration) {
      const p = d / duration;
      const val = Math.sin(p * Math.PI);
      if (val > maxBlink) maxBlink = val;
    }
  }
  return maxBlink;
}
