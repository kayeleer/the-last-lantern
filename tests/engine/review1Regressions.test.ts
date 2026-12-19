import { expect, test } from 'vitest';
import {
  applyCompletedRun,
  computeCardPreview,
  computeRunChecksum,
  createDefaultProfile,
  createRun,
  getPublicDeckTracker,
  validateAction,
  validateRunState,
  type RunState,
} from '../../src/engine';
import { act, arrange, equip, fight, merchant } from './fixtures';

function reverseKeysDeep<T>(value: T): T {
  if (Array.isArray(value)) return value.map(reverseKeysDeep) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).reverse()) {
      out[k] = reverseKeysDeep((value as Record<string, unknown>)[k]);
    }
    return out as T;
  }
  return value;
}

test('H1: Classic run with injected Descent abilities fails validation and grants no rewards', () => {
  const base = createRun({ mode: 'daily-classic', seed: '2026-12-18' });
  const tainted: RunState = {
    ...base,
    player: { ...base.player, keepsakeId: 'skeleton-key' },
    streak: { count: 2, tier: 'kindle', maxCountThisRun: 2 },
    floorCounters: { ...base.floorCounters, pendingEchoHeal: 2, phoenixAshArmed: true },
    room: { ...base.room!, oraclesEyeActive: true },
  };
  expect(validateRunState(tainted).length).toBeGreaterThan(0);
  const tracker = getPublicDeckTracker(tainted);
  expect(tracker.topRevealedDrawCards).toEqual([]);

  const taintedWin: RunState = {
    ...tainted,
    phase: 'victory',
    outcome: 'victory',
    score: 20,
    room: null,
    drawPile: [],
  };
  const profile = createDefaultProfile();
  expect(applyCompletedRun(profile, taintedWin)).toBe(profile);
});

test('H2: forged revision-0 victory with unresolved cards fails validation and awards 0 Embers', () => {
  const base = createRun({ mode: 'daily-classic', seed: '2026-12-18' });
  const forged: RunState = {
    ...base,
    phase: 'victory',
    outcome: 'victory',
    score: 20,
  };
  expect(validateRunState(forged).length).toBeGreaterThan(0);
  const profile = createDefaultProfile();
  const nextProfile = applyCompletedRun(profile, forged);
  expect(nextProfile.embers).toBe(0);
  expect(nextProfile.totalRuns).toBe(0);
});

test('H5: weaponHasNoPublicTargets considers aggregate remaining draw-pile monsters', () => {
  const base = createRun({ mode: 'classic', seed: '5' });
  // Place a weapon in the opening room alongside non-monster cards while all monsters remain in draw pile.
  const deckCards = Object.values(base.cards);
  const weapons = deckCards.filter((c) => c.kind === 'weapon');
  const potions = deckCards.filter((c) => c.kind === 'potion');
  const monsters = deckCards.filter((c) => c.kind === 'monster');
  const freshState: RunState = {
    ...base,
    room: {
      ...base.room!,
      cardIds: [weapons[0].id, potions[0].id, weapons[1].id, potions[1].id],
    },
    drawPile: [
      ...monsters.map((c) => c.id),
      ...weapons.slice(2).map((c) => c.id),
      ...potions.slice(2).map((c) => c.id),
    ],
  };
  const equipped = equip(freshState, weapons[0].id);
  expect(getPublicDeckTracker(equipped).weaponHasNoPublicTargets).toBe(false);

  // Exhausted weapon (cap 2) with only rank 3+ monsters left in room + draw pile reports true.
  const exhausted = arrange(['clubs-2', 'clubs-3', 'clubs-4', 'spades-5'], 'warden');
  const afterCap2 = fight(exhausted, 'clubs-2');
  expect(afterCap2.player.weapon?.cap).toBe(2);
  expect(getPublicDeckTracker(afterCap2).weaponHasNoPublicTargets).toBe(true);
});

test('M1: rejected preview for concealed Widow card matches absent card rejection', () => {
  const m = merchant();
  m.bossSchedule[1] = 'veiled-widow';
  const next = act(m, { type: 'ADVANCE_FLOOR' });
  const hidden = next.room!.concealedCardId!;
  const absent = next.drawPile[0];

  expect(
    validateAction(next, { type: 'EQUIP_WEAPON', cardId: hidden, expectedRevision: next.revision }),
  ).toBe('CARD_CONCEALED');
  const hiddenPreview = computeCardPreview(next, {
    type: 'EQUIP_WEAPON',
    cardId: hidden,
    expectedRevision: next.revision,
  });
  const absentPreview = computeCardPreview(next, {
    type: 'EQUIP_WEAPON',
    cardId: absent,
    expectedRevision: next.revision,
  });
  expect(hiddenPreview).toEqual(absentPreview);
});

test('M3: computeRunChecksum is invariant to object key insertion order', () => {
  const s = createRun({ mode: 'classic', seed: 'canonical-check' });
  expect(computeRunChecksum(reverseKeysDeep(s))).toBe(computeRunChecksum(s));
});

test('L1: Phoenix Ash saving lethal hit at 1 HP still counts 1 floor HP lost', () => {
  const s = arrange(['clubs-10', 'clubs-2', 'hearts-5', 'diamonds-4'], 'warden');
  s.player.hp = 1;
  s.player.guard = 0;
  s.player.weapon = null;
  s.floorCounters.phoenixAshArmed = true;
  const after = fight(s, 'clubs-10', 'barehanded');
  expect(after.player.hp).toBe(1);
  expect(after.floorCounters.phoenixAshArmed).toBe(false);
  expect(after.floorCounters.hpLostOnFloor).toBe(1);
});
