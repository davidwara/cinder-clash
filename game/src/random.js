// A tiny seeded generator (mulberry32). The fight itself is deterministic — the only random
// things are cosmetic (embers, spark scatter, CPU hesitation) — so a screenshot seed always
// replays the same frame, down to the direction each spark flies.

export function createRng(seed) {
  let state = (Number(seed) || 1) >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform in [lo, hi). */
export function range(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}

/** A whole number in [lo, hi]. */
export function pick(rng, lo, hi) {
  return Math.floor(range(rng, lo, hi + 1));
}
