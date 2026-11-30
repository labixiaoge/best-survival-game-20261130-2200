// Seeded random only: mulberry32. The whole game — world layout, weather,
// spawns, particles — draws from one seeded stream, so ?shot=…&seed=1
// always paints the same frame and main.ts output is byte-identical twice.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a seeded stream. */
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element from an array with a seeded stream. */
export function randomPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
