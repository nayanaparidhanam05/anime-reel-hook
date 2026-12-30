/**
 * Deterministic seeded PRNG (Mulberry32) and pure frame-driven math utilities.
 * Never use Math.random(), THREE.Clock, requestAnimationFrame, or useFrame().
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
