export function nextRandom(seed: number) {
  const state = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state };
}
export function mulberry32(seed: number) {
  return () => {
    const r = nextRandom(seed);
    seed = r.state;
    return r.value;
  };
}
