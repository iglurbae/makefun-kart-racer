// Deterministic seeded RNG (mulberry32): the same seed always builds the same
// scenery, item draws and AI lines, which is what makes the ?shot= screenshot
// scenes reproducible frame-for-frame.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export const range = (rng, lo, hi) => lo + rng() * (hi - lo);
