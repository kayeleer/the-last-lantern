import { expect, test } from 'vitest';
import {
  validateContent,
  CHALLENGES,
  FLOORS,
  CLASSIC_DECK,
  COSMETICS,
  RELICS,
  BOSS_POOLS,
  cardDisplayName,
} from '../../src/content';
import { generateBossSchedule, generateShareCode, normalizeSeed, dailySeed } from '../../src/engine';
test('content totals and unique IDs', () => {
  expect(validateContent()).toEqual([]);
  expect(CHALLENGES).toHaveLength(4);
  expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(4);
  expect(FLOORS.map((f) => f.cards.length)).toEqual([20, 26, 32, 38, 44]);
  expect(CLASSIC_DECK).toHaveLength(44);
  expect(COSMETICS.reduce((a, b) => a + b.cost, 0)).toBe(1160);
  expect(RELICS.filter((r) => r.excludeFromFinalShop).map((r) => r.id)).toEqual([
    'merchants-ring',
    'usurers-purse',
  ]);
  expect(cardDisplayName('spades', 14)).toBe('♠A');
});
test('boss pools produce three distinct seeded curses', () => {
  const seen = new Set();
  for (let i = 0; i < 100; i++) {
    const list = generateBossSchedule(String(i));
    expect(new Set(list.filter(Boolean)).size).toBe(3);
    list.forEach((id, j) => {
      if (id) {
        seen.add(id);
        expect(BOSS_POOLS[j + 1]).toContain(id);
      }
    });
  }
  expect(seen.size).toBe(8);
});
test('UTC date, normalized ASCII and portable seed codes', () => {
  expect(dailySeed(new Date('2026-05-28T23:40:00-06:00'))).toBe('2026-05-29');
  expect(normalizeSeed('  abéC  ')).toBe('ABC');
  expect(generateShareCode('fixed')).toMatch(/^LL1-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
});
