// A small seeded random generator (mulberry32) so a ?seed=N game always plays
// the same way: the same tiles, the same order, the same screenshots.
export function createRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A shuffled copy of `items`, drawn from `rand`. */
export function shuffled(items, rand) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** `count` distinct items drawn at random from `items`, drawn from `rand`. */
export function sample(items, rand, count) {
  return shuffled(items, rand).slice(0, count);
}
