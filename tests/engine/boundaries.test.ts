import { expect, test } from 'vitest';
import { ACHIEVEMENTS, BOSSES, FLOORS, RELICS, TUTORIAL_DECK } from '../../src/content';
import {
  applyCompletedRun,
  assertRunInvariants,
  computeCardPreview,
  createDefaultProfile,
  createRun,
  getLegalActions,
  reduceGame,
  validateAction,
  type GameAction,
  type RunState,
} from '../../src/engine';
import { draft } from '../../src/engine/internal';
import { loadActiveRun, createMemoryStorage, saveActiveRun } from '../../src/persistence';
import { act, arrange, drink, fight, merchant } from './fixtures';

test('all achievement IDs are reachable and tutorial runs award nothing', () => {
  const padClassic = (st: ReturnType<typeof arrange>) => {
    for (const c of FLOORS[4].cards) {
      if (!st.cards[c.id]) {
        st.cards[c.id] = { ...c };
        st.discardPile.push(c.id);
      }
    }
    return st;
  };
  const s = padClassic(arrange(['clubs-2']));
  s.stake = 'blood-moon';
  s.floor = 5;
  s.activeBossId = s.bossSchedule[4];
  const win = fight(s, 'clubs-2');
  Object.assign(win.stats, {
    goldFromBarehanded: 6,
    maxWeaponKillChain: 5,
    overhealGuardGained: 15,
    cardsExchanged: 6,
    peakGoldHeld: 40,
    bossesDefeated: BOSSES.map((v) => v.id),
    relicsDiscovered: RELICS.map((v) => v.id),
    floorScores: [100, 100, 100, 100, 100],
  });
  win.score = Math.floor(win.stats.totalScore * 1.25);
  const profile = applyCompletedRun(createDefaultProfile(), win);
  const one = padClassic(arrange(['clubs-2'], 'classic'));
  one.player.hp = 3;
  const low = fight(one, 'clubs-2', 'barehanded');
  const after = applyCompletedRun(profile, low);
  const perfect = drink(padClassic(arrange(['hearts-10'], 'classic')), 'hearts-10');
  const all = applyCompletedRun(after, perfect);
  expect([...all.achievements].sort()).toEqual(ACHIEVEMENTS.map((a) => a.id).sort());
  const tut = draft(createRun({ mode: 'classic', seed: 'TUTORIAL', tutorial: true }));
  tut.drawPile = [];
  tut.discardPile = TUTORIAL_DECK.slice(0, 12);
  tut.room = {
    ...tut.room!,
    cardIds: [TUTORIAL_DECK[12]],
    isTerminalRoom: true,
    requiredResolutions: 1,
    resolvedInRoom: 0,
    committed: false,
  };
  const tutorialWin = fight(tut, TUTORIAL_DECK[12], 'barehanded');
  expect(applyCompletedRun(all, tutorialWin)).toEqual({
    ...all,
    tutorialCompleted: true,
  });
  expect(applyCompletedRun(all, low)).toBe(all);
});
test('invalid actions reject without mutation or RNG use', () => {
  const s = createRun({ mode: 'descent', seed: 'bad-target' });
  const state = JSON.stringify(s);
  const bad: GameAction[] = [
    { type: 'RESOLVE_MONSTER', method: 'barehanded', cardId: s.drawPile[0], expectedRevision: 0 },
    { type: 'SHOP_REROLL', expectedRevision: 0 },
    { type: 'USE_CONSUMABLE', slot: 0, expectedRevision: 0 },
    { type: 'USE_MASTER_KEY', expectedRevision: 0, cardId: s.room!.cardIds[0] },
  ];
  for (const a of bad) {
    const r = reduceGame(s, a);
    expect(r.accepted).toBe(false);
    expect(r.events).toEqual([]);
    expect(r.state).toBe(s);
    expect(computeCardPreview(s, a).legal).toBe(false);
    expect(JSON.stringify(s)).toBe(state);
  }
});
test('Banish cannot exceed one per shop, two per run, and enchantments have a separate limit', () => {
  let s = merchant();
  for (const serviceId of ['ward', 'temper'] as const)
    s = act(s, { type: 'SHOP_APPLY_SERVICE', targetIdentity: 'diamonds-3', serviceId });
  expect(s.persistentEnchantments['diamonds-3']).toBe('temper');
  expect(
    validateAction(s, {
      type: 'SHOP_APPLY_SERVICE',
      targetIdentity: 'hearts-3',
      serviceId: 'brew',
      expectedRevision: s.revision,
    }),
  ).toBe('SERVICE_LIMIT');
  s = act(s, { type: 'SHOP_APPLY_SERVICE', targetIdentity: 'clubs-2', serviceId: 'banish' });
  const second = {
    type: 'SHOP_APPLY_SERVICE',
    targetIdentity: 'clubs-3',
    serviceId: 'banish',
    expectedRevision: s.revision,
  } as const;
  expect(validateAction(s, second)).toBe('BANISH_LIMIT');
  expect(s.shop?.serviceOffers.find((o) => o.serviceId === 'banish')?.price).toBe(16);
  s.shop!.banishesBought = 0;
  s = act(s, second);
  expect(s.player.gold).toBe(64);
  s.shop!.banishesBought = 0;
  expect(validateAction(s, { ...second, targetIdentity: 'clubs-4', expectedRevision: s.revision })).toBe(
    'BANISH_LIMIT',
  );
});
test('checkpoint after Banish retains the completed floor, next floor excludes the target', () => {
  let s: RunState = createRun({ mode: 'descent', seed: 'Banish-save', classId: 'pugilist' });
  // Table-driven safe combats keep this fixture independent of deck order.
  while (s.phase === 'playing' || s.phase === 'shrine') {
    if (s.phase === 'shrine') {
      s = act(s, { type: 'CHOOSE_SHRINE', option: 'leave' });
      continue;
    }
    const floor = draft(s);
    floor.player.hp = 20;
    floor.player.guard = 10;
    const a = getLegalActions(floor).find(
      (v) => v.type === 'RESOLVE_MONSTER' || v.type === 'EQUIP_WEAPON' || v.type === 'USE_POTION',
    )!;
    s = reduceGame(floor, a).state;
  }
  s = act(s, { type: 'SHOP_APPLY_SERVICE', targetIdentity: 'clubs-2', serviceId: 'banish' });
  assertRunInvariants(s);
  const db = createMemoryStorage();
  saveActiveRun(s, db);
  const loaded = loadActiveRun(db).state!;
  expect(loaded.cards['clubs-2']).toBeDefined();
  const next = act(loaded, { type: 'ADVANCE_FLOOR' });
  assertRunInvariants(next);
  expect(next.cards['clubs-2']).toBeUndefined();
});
test('no preview discloses a future inventory, scout order or concealed identity', () => {
  const s = merchant(),
    a = { type: 'SHOP_REROLL', expectedRevision: s.revision } as const;
  const other = draft(s);
  other.seed = 'ANOTHER';
  expect(reduceGame(s, a).state.shop?.relicOffers).not.toEqual(reduceGame(other, a).state.shop?.relicOffers);
  expect(computeCardPreview(s, a)).toEqual(computeCardPreview(other, a));
  const scout = { type: 'CHOOSE_CAMPFIRE', choice: 'scout', expectedRevision: 0 } as const;
  expect(computeCardPreview(s, scout)).toEqual(computeCardPreview(other, scout));
  const n = arrange(['clubs-5', 'clubs-4', 'clubs-2', 'spades-7', 'diamonds-9']);
  n.activeBossId = 'veiled-widow';
  n.room!.concealedCardId = 'spades-7';
  const preview = computeCardPreview(n, {
    type: 'RESOLVE_MONSTER',
    method: 'armed',
    cardId: 'clubs-2',
    expectedRevision: 0,
  });
  expect(JSON.stringify(preview)).not.toMatch(/spades-7|♠7|diamonds-9|♦9/);
});
test('fatal combat cannot pay vampiric, guard or gold rewards, and previews show no false survival', () => {
  const s = arrange(['clubs-8'], 'warden', ['red-ledger', 'pit-fighters-belt', 'broken-tooth']);
  s.cards['clubs-8'].enchantment = 'vampiric';
  s.player.hp = 1;
  s.floorCounters.barehandedKills = 2;
  const n = fight(s, 'clubs-8', 'barehanded');
  expect(n.outcome).toBe('defeat');
  expect(n.player).toMatchObject({ hp: 0, guard: 0, gold: 3 });
  expect(n.stats.barehandedKills).toBe(0);
  expect(n.defeatRecap?.breakdown.map((t) => t.sourceId)).toEqual([
    'printed-rank',
    'brawler-set-3',
    'absorb',
    'guard',
    'combat',
  ]);
});
