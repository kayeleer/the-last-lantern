export function hashString(input: string) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const normalizeSeed = (seed: string) =>
  seed
    .trim()
    .replace(/[^\x20-\x7e]/g, '')
    .toUpperCase()
    .trim() || 'LANTERN';
export const hashSeed = (seed: string) => hashString(normalizeSeed(seed));
export function generateShareCode(entropy: string | number = Date.now()) {
  const part = (i: number) =>
    hashSeed(String(entropy) + '-' + i)
      .toString(36)
      .toUpperCase()
      .padStart(4, '0')
      .slice(-4);
  return 'LL1-' + part(0) + '-' + part(1);
}
