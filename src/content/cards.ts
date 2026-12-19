import type { CardInstance, Rank, Suit } from '../engine/types';

export const SUITS = ['clubs', 'spades', 'diamonds', 'hearts'] as const;
export const rankLabel = (rank: number) => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[rank] ?? String(rank);
export const suitSymbol = (suit: Suit) => ({ clubs: '♣', spades: '♠', diamonds: '♦', hearts: '♥' })[suit];
export const cardDisplayName = (suit: Suit, rank: number) => suitSymbol(suit) + rankLabel(rank);
export const cardIdentity = (suit: Suit, rank: Rank) => suit + '-' + rank;
export function makeCard(suit: Suit, rank: Rank): CardInstance {
  if (!Number.isInteger(rank) || rank < 2 || rank > (suit === 'hearts' || suit === 'diamonds' ? 10 : 14))
    throw RangeError('Invalid rank');
  const identity = cardIdentity(suit, rank);
  return {
    id: identity,
    identity,
    suit,
    rank,
    kind: suit === 'diamonds' ? 'weapon' : suit === 'hearts' ? 'potion' : 'monster',
    isClassStarter: false,
    enchantment: null,
    carriedFromPrevRoom: false,
    elite: null,
  };
}
const additions: [Rank[], Rank[], number, number][] = [
  [[2, 3, 4, 5, 7, 10], [3, 5, 7, 9], 0, 0],
  [[6, 11], [4], 0, 0],
  [[8, 12], [8], 1, 0],
  [[13], [2, 10], 1, 1],
  [[9, 14], [6], 2, 1],
];
export const FLOORS = additions.map(([, , weaponBonus, potionBonus], index) => {
  const ranks = (offset: 0 | 1) =>
    additions
      .slice(0, index + 1)
      .flatMap((row) => row[offset])
      .sort((a, b) => a - b);
  const black = ranks(0),
    red = ranks(1);
  const cards = SUITS.flatMap((suit, i) => (i < 2 ? black : red).map((rank) => makeCard(suit, rank)));
  return { floor: index + 1, black, red, weaponBonus, potionBonus, cards };
});
export const floorDefinition = (floor: number) =>
  FLOORS[Math.min(FLOORS.length, Math.max(1, floor)) - 1];
export const CLASSIC_DECK = FLOORS[4].cards;
export const CARD_BY_ID = Object.fromEntries(CLASSIC_DECK.map((c) => [c.identity, c]));
export const buildClassicDeck = () => CLASSIC_DECK.map((c) => ({ ...c }));
