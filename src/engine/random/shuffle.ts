import { nextRandom } from './mulberry32';
export function shuffle<T>(input: readonly T[], seed: number) {
  const cards = input.slice();
  for (let i = cards.length - 1; i > 0; i--) {
    const r = nextRandom(seed),
      j = Math.floor(r.value * (i + 1));
    seed = r.state;
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return { cards, state: seed };
}
