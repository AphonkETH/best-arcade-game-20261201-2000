// Seeded random numbers (mulberry32) so staged screenshot scenes and the
// wave director are reproducible from a single seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted(rng, entries) {
  let total = 0;
  for (const [, weight] of entries) total += weight;
  let roll = rng() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return entries[entries.length - 1][0];
}

export function randomIn(rng, min, max) {
  return min + rng() * (max - min);
}

export function randomEdgePoint(rng, width, height, margin) {
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: randomIn(rng, margin, width - margin), y: margin };
  if (side === 1) return { x: randomIn(rng, margin, width - margin), y: height - margin };
  if (side === 2) return { x: margin, y: randomIn(rng, margin, height - margin) };
  return { x: width - margin, y: randomIn(rng, margin, height - margin) };
}
