import { expect, test } from 'vitest';
import { BOSS_POOLS, FLOORS, RELICS, SERVICES } from '../../src/content';
import {
  applyCompletedRun,
  buildFloorDeck,
  computeCardPreview,
  createDefaultProfile,
  createRun,
  effectiveWeaponPower,
  getBanishImpactPreview,
  getLegalActions,
  getPublicDeckTracker,
  lanternStreak,
  reduceGame,
  rerollCost,
  validateAction,
  type GameAction,
  type RelicId,
} from '../../src/engine';
import { draft } from '../../src/engine/internal';
import { act, arrange, avoid, drink, equip, fight, item, merchant, relics } from './fixtures';

test.each([1, 2, 3, 4, 5])('floor %i bonuses only affect Dungeon gear', (floor) => {
  const s = arrange(['diamonds-3', 'hearts-4', 'clubs-2'], 'warden', ['whetstone']);
  s.floor = floor;
  expect(buildFloorDeck(floor)).toHaveLength(14 + 6 * floor);
  expect(effectiveWeaponPower(s)).toBe(4);
  const n = equip(s, 'diamonds-3');
  expect(effectiveWeaponPower(n)).toBe([4, 4, 5, 5, 6][floor - 1]);
  expect(
    computeCardPreview(n, { type: 'USE_POTION', cardId: 'hearts-4', expectedRevision: 1 }).effectiveHeal,
  ).toBe(floor >= 4 ? 5 : 4);
});
test.each([
  ['warden', 20, 4],
  ['pugilist', 18, 0],
  ['apothecary', 16, 3],
  ['cutpurse', 18, 3],
] as const)('%s starts with class gear and Blood Moon only cuts entry HP', (classId, hp, power) => {
  const s = createRun({ mode: 'descent', classId, seed: 'stake', stake: 'blood-moon' });
  expect(s.player).toMatchObject({ hp: hp - 2, maxHp: 20, guard: classId === 'warden' ? 2 : 0, gold: 3 });
  expect(effectiveWeaponPower(s)).toBe(power);
});
test('Brawler counters use surviving printed-rank kills and precombat HP', () => {
  let s = arrange(['clubs-8', 'clubs-6', 'spades-6', 'clubs-2'], 'pugilist', [
    'brass-knuckles',
    'heart-of-the-ox',
    'pit-fighters-belt',
    'red-ledger',
  ]);
  s.player.hp = 8;
  s = fight(s, 'clubs-8', 'barehanded');
  // Brawler 2-set (+1 guard) & 3-set (-1 barehanded dmg) stack with relics
  expect(s.player).toMatchObject({ hp: 6, guard: 3, gold: 5 });
  s = fight(s, 'clubs-6', 'barehanded');
  expect(s.player).toMatchObject({ hp: 6, guard: 4, gold: 7 });
  relics(s, ['broken-tooth', 'red-ledger']);
  s = fight(s, 'spades-6', 'barehanded');
  // 3rd barehanded kill triggers Wrapped Knuckles (+2 guard) + Brawler 2-set (+1 guard) = 3 guard
  expect(s.player).toMatchObject({ hp: 8, guard: 3, gold: 7 });
  expect(s.floorCounters.redLedgerUsed).toBe(2);
});
test('Serrate and The Unbroken Edge consume both opportunities and override Tongs', () => {
  let s = arrange(['diamonds-8', 'clubs-4', 'clubs-3', 'clubs-2'], 'warden', [
    'the-unbroken-edge',
    'forgemasters-tongs',
  ]);
  s.cards['diamonds-8'].enchantment = 'serrate';
  s = fight(equip(s, 'diamonds-8'), 'clubs-4');
  expect(s.player.weapon).toMatchObject({
    cap: null,
    serrateUsed: true,
    unbrokenEdgeUsed: true,
    tongsUsed: true,
  });
  expect(fight(s, 'clubs-3').player.weapon?.cap).toBe(3);
});
test('Hollow King destroys the entire rack before preservation', () => {
  const s = arrange(['diamonds-8', 'clubs-4', 'hearts-7'], 'warden', [
    'the-unbroken-edge',
    'forgemasters-tongs',
  ]);
  s.activeBossId = 'hollow-king';
  s.cards['diamonds-8'].enchantment = 'serrate';
  const n = fight(equip(s, 'diamonds-8'), 'clubs-4');
  expect(n.player.weapon).toBeNull();
  expect(n.discardPile).toEqual(['starter-warden', 'diamonds-8', 'clubs-4']);
});
test('Tongs minimum and Rust King Hilt reach spend once', () => {
  let s = arrange(['diamonds-8', 'clubs-3', 'clubs-9', 'clubs-10'], 'warden', [
    'quicksilver-hilt',
    'forgemasters-tongs',
  ]);
  s.activeBossId = 'rust-king';
  s = fight(equip(s, 'diamonds-8'), 'clubs-3');
  expect(s.player.weapon?.cap).toBe(8);
  expect(s.room?.quicksilverHiltUsed).toBe(false);
  expect(
    validateAction(s, { type: 'RESOLVE_MONSTER', method: 'armed', cardId: 'clubs-10', expectedRevision: 2 }),
  ).toBe('WEAPON_CAP_EXCEEDED');
  s = fight(s, 'clubs-9');
  expect(s.room?.quicksilverHiltUsed).toBe(true);
});
test('Sword Knot uses lifetime kills while barehanded combat resets the bounty', () => {
  let s = arrange(['clubs-4', 'clubs-2', 'clubs-3', 'spades-3', 'hearts-2'], 'warden', ['sword-knot']);
  s.player.guard = 0;
  s = fight(fight(fight(fight(s, 'clubs-4'), 'clubs-2', 'barehanded'), 'clubs-3'), 'spades-3');
  expect(s.player.weapon).toMatchObject({
    lifetimeKills: 3,
    consecutiveArmedKills: 2,
    armedStreakGoldAwarded: false,
  });
  expect(s.player.guard).toBe(2);
});
test('third consecutive kill, two clean kills and lantern tiers', () => {
  let s = arrange(['clubs-4', 'spades-4', 'clubs-3', 'clubs-2']);
  s = fight(fight(fight(s, 'clubs-4'), 'spades-4'), 'clubs-3');
  expect(s.player.gold).toBe(5);
  expect(s.streak.tier).toBe('blaze');
  expect([1, 2, 3, 4, 5, 6].map((n) => lanternStreak(n).bonus)).toEqual([25, 30, 35, 40, 50, 50]);
});
test('shared overheal snapshot, Copper Flask, Covenant and Second Draught', () => {
  let s = arrange(['hearts-7', 'clubs-5', 'hearts-10', 'hearts-8'], 'apothecary', [
    'blood-chalice',
    'copper-flask',
    'crimson-covenant',
    'second-draught',
  ]);
  s.player.hp = 20;
  s = drink(s, 'hearts-7');
  // Blood Alchemist 2-set adds +2g on first overheal per floor (+1 Copper Flask -> +3g total)
  expect(s.player).toMatchObject({ hp: 20, gold: 6, guard: 5 });
  expect(s.room?.crimsonCovenantArmed).toBe(true);
  s = fight(s, 'clubs-5', 'barehanded');
  expect(s.player.guard).toBe(4);
  s = drink(s, 'hearts-10');
  // Blood Alchemist 3-set adds +1 heal before halving (12/2=6 -> +3 guard via Blood Chalice)
  expect(s.player.guard).toBe(7);
  expect(s.room?.crimsonCovenantArmed).toBe(false);
  expect(s.floorCounters.secondDraughtUsed).toBe(true);
  expect(
    computeCardPreview(s, { type: 'USE_POTION', cardId: 'hearts-8', expectedRevision: 3 }).effectiveHeal,
  ).toBe(0);
});
test('Leech Saint ordinary charge, Brew, Coil, Cleanse and half rounding', () => {
  const s = arrange(['hearts-5', 'hearts-6', 'hearts-4'], 'warden', ['distillers-coil', 'second-draught']);
  s.activeBossId = 'leech-saint';
  s.player.hp = 1;
  s.cards['hearts-5'].enchantment = 'brew';
  s.cards['hearts-6'].enchantment = 'cleanse';
  const n = drink(s, 'hearts-5');
  expect(n.player.hp).toBe(8);
  const m = drink(n, 'hearts-6');
  expect(m.player).toMatchObject({ hp: 11, guard: 4 });
  expect(m.floorCounters.leechSaintUsed).toBe(1);
  expect(drink(s, 'hearts-6').player.hp).toBe(8);
});
test('Echo waits for commitment, survives Avoid and expires on floor end', () => {
  let s = arrange([
    'hearts-2',
    'clubs-3',
    'clubs-2',
    'spades-5',
    'spades-2',
    'clubs-5',
    'clubs-4',
    'spades-3',
  ]);
  s.player.hp = 10;
  s.cards['hearts-2'].enchantment = 'echo';
  s = avoid(fight(fight(drink(s, 'hearts-2'), 'clubs-3'), 'clubs-2'));
  expect(s.player.hp).toBe(12);
  expect(s.floorCounters.pendingEchoHeal).toBe(2);
  s = fight(s, 'spades-3', 'barehanded');
  expect(s.player.hp).toBe(13);
  expect(s.floorCounters.pendingEchoHeal).toBe(0);
  const terminal = arrange(['hearts-5']);
  terminal.cards['hearts-5'].enchantment = 'echo';
  expect(drink(terminal, 'hearts-5').floorCounters.pendingEchoHeal).toBe(0);
});
test('Cutpurse, Smoke-Stained Cloak, Compass and forced commitment under repeated Avoid', () => {
  let s = arrange(['clubs-2', 'clubs-3', 'clubs-4', 'clubs-5', 'clubs-6'], 'cutpurse', [
    'smoke-stained-cloak',
    'crooked-compass',
  ]);
  s = avoid(avoid(s));
  // Shadow Scoundrel 2-set adds +2 guard on first Avoid per floor
  expect(s.player).toMatchObject({ gold: 6, guard: 8 });
  expect(s.room?.committedRoomNumber).toBe(0);
  expect(validateAction(s, { type: 'AVOID_ROOM', expectedRevision: 2 })).toBe('AVOID_CONSECUTIVE');
  s.belt[0] = { id: 'bomb', definitionId: 'smoke-bomb' };
  expect(validateAction(s, { type: 'USE_CONSUMABLE', slot: 0, expectedRevision: 2 })).toBe(
    'AVOID_CONSECUTIVE',
  );
});
test('Gaoler converts Compass to entry guard, Purse and Fortify clamp', () => {
  const s = merchant();
  s.bossSchedule[1] = 'gaoler';
  relics(s, ['crooked-compass', 'usurers-purse']);
  const n = act(s, { type: 'ADVANCE_FLOOR' });
  expect(n.player.guard).toBe(7);
  expect(validateAction(n, { type: 'AVOID_ROOM', expectedRevision: 1 })).toBe('AVOID_BOSS_FORBIDDEN');
  expect(
    act(act(s, { type: 'CHOOSE_CAMPFIRE', choice: 'fortify' }), { type: 'ADVANCE_FLOOR' }).player.guard,
  ).toBe(10);
});
test('Lantern, Skeleton Key, Master Key, Transposition send targets to bottom', () => {
  let s = arrange(['clubs-2', 'clubs-3', 'clubs-4', 'clubs-5', 'clubs-6', 'clubs-7', 'clubs-8'], 'cutpurse', [
    'thiefs-lantern',
    'master-key',
  ]);
  expect(getPublicDeckTracker(s).topRevealedDrawCards.map((c) => c.rank)).toEqual([6, 7]);
  s = act(s, { type: 'USE_KEEPSAKE_EXCHANGE', cardId: 'clubs-2' });
  s = fight(s, 'clubs-3');
  s = act(s, { type: 'USE_MASTER_KEY', cardId: 'clubs-4' });
  s = item(s, 'transposition', 'clubs-5');
  expect(s.drawPile).toEqual(['clubs-2', 'clubs-4', 'clubs-5']);
  expect(s.stats.cardsExchanged).toBe(3);
});
test('Marked Coin pays for the carried monster in the new room', () => {
  let s = arrange(['clubs-2', 'clubs-3', 'clubs-4', 'clubs-5', 'clubs-6'], 'warden', ['marked-coin']);
  for (const id of ['clubs-2', 'clubs-3', 'clubs-4']) s = fight(s, id, 'barehanded');
  expect(fight(s, 'clubs-5', 'barehanded').floorCounters.markedCoinUsed).toBe(1);
});
test('Crown only spends on positive damage before guard and Golden Fang pays once', () => {
  let s = arrange(['diamonds-9', 'clubs-9', 'clubs-8', 'clubs-10'], 'warden', [
    'crown-of-avarice',
    'golden-fang',
  ]);
  s.player.gold = 15;
  s = fight(equip(s, 'diamonds-9'), 'clubs-9');
  expect(s.room?.crownOfAvariceUsed).toBe(false);
  expect(s.player.gold).toBe(17);
  s = fight(s, 'clubs-8', 'barehanded');
  expect(s.room?.crownOfAvariceUsed).toBe(true);
  expect(s.player.hp).toBe(16);
  expect(fight(s, 'clubs-10', 'barehanded').player.hp).toBe(6);
});
test('Veiled Widow never hides terminal cards and Oracle only reveals usable information', () => {
  const s = merchant();
  s.bossSchedule[1] = 'veiled-widow';
  let n = act(s, { type: 'ADVANCE_FLOOR' });
  const hidden = n.room!.concealedCardId!;
  const a = { type: 'EQUIP_WEAPON', cardId: hidden, expectedRevision: n.revision } as const;
  expect(validateAction(n, a)).toBe('CARD_CONCEALED');
  expect(computeCardPreview(n, a).reason).toBe('CARD_NOT_IN_ROOM');
  expect(JSON.stringify(computeCardPreview(n, a))).not.toContain(hidden);
  n = item(n, 'oracles-eye');
  expect(n.room?.concealedCardId).toBeNull();
  expect(getPublicDeckTracker(n).topRevealedDrawCards).toHaveLength(5);
  const t = arrange(['clubs-2', 'clubs-3', 'clubs-4', 'clubs-5', 'clubs-6']);
  t.activeBossId = 'veiled-widow';
  const terminal = fight(
    fight(fight(t, 'clubs-2', 'barehanded'), 'clubs-3', 'barehanded'),
    'clubs-4',
    'barehanded',
  );
  expect(terminal.room).toMatchObject({ concealedCardId: null, isTerminalRoom: true });
});
test('Twin charges, Weaken, Gild and Vampiric', () => {
  let s = arrange(['clubs-10', 'spades-10', 'clubs-2', 'clubs-3']);
  s.activeBossId = 'twin-executioners';
  s.cards['clubs-10'].enchantment = 'weaken';
  s.cards['spades-10'].enchantment = 'gild';
  s.cards['clubs-2'].enchantment = 'vampiric';
  s = fight(fight(s, 'clubs-10'), 'spades-10');
  expect(s.floorCounters.twinExecutionersUsed).toBe(2);
  expect(s.player).toMatchObject({ hp: 8, gold: 6 });
  expect(fight(s, 'clubs-2').player.hp).toBe(11);
});
test('Toll Collector takes up to two before completion reward and Purse replaces interest', () => {
  const s = arrange(['clubs-2'], 'warden', ['usurers-purse']);
  s.activeBossId = 'toll-collector';
  s.player.gold = 1;
  const n = fight(s, 'clubs-2');
  expect(n.player.gold).toBe(10);
  expect(n.stats.bossesDefeated).toEqual(['toll-collector']);
});
test('Mourning Bell only rings on first fight of third committed room, Banish changes terminal timing', () => {
  let s = arrange(['clubs-2', 'spades-2', 'clubs-3']);
  s.activeBossId = 'mourning-bell';
  s.room!.committedRoomNumber = 2;
  s = fight(fight(s, 'clubs-2'), 'spades-2');
  expect(s.player.hp).toBe(18);
  for (const floor of [3, 4]) {
    const shop = merchant(floor);
    shop.shop!.nextBossId = 'mourning-bell';
    const impact = getBanishImpactPreview(shop, 'clubs-2');
    expect([
      impact.currentRooms,
      impact.nextRooms,
      impact.currentTerminalSize,
      impact.nextTerminalSize,
    ]).toEqual(floor === 3 ? [13, 12, 2, 4] : [15, 14, 2, 4]);
    expect(impact.mourningBellImpact).toContain(floor === 3 ? 'now rings' : 'removed');
  }
});
test('Stone Skin, Healing Salve, Reforge Scroll and Smoke Bomb', () => {
  let s = arrange(['clubs-2', 'clubs-3', 'clubs-4', 'clubs-5', 'clubs-6']);
  s.player.hp = 10;
  s = item(item(item(avoid(s), 'smoke-bomb'), 'stone-skin'), 'healing-salve');
  expect(s.player).toMatchObject({ hp: 14, guard: 7 });
  expect(s.room?.potionUsedInRoom).toBe(false);
  s = item(fight(s, s.room!.cardIds[0]), 'reforge-scroll');
  expect(s.player.weapon).toMatchObject({ cap: null, lifetimeKills: 1 });
});
test('Execution Seal commits, awards base score, leaves combat counters and weapon untouched', () => {
  const s = arrange(['clubs-5', 'clubs-3']);
  s.activeBossId = 'hollow-king';
  s.cards['clubs-5'].enchantment = 'gild';
  const n = item(s, 'execution-seal', 'clubs-5');
  expect(n.room).toMatchObject({ committed: true, resolvedInRoom: 1, hollowKingBreakUsed: false });
  expect(n.score).toBe(50);
  expect(n.player).toEqual(s.player);
});
test('Phoenix Ash saves a lethal final combat, resets streak and Blood Moon multiplies exactly once', () => {
  const s = arrange(['clubs-14']);
  s.floor = 5;
  s.player.hp = 1;
  s.stake = 'blood-moon';
  s.streak.count = 4;
  const n = fight(item(s, 'phoenix-ash'), 'clubs-14', 'barehanded');
  expect(n.outcome).toBe('victory');
  expect(n.player.hp).toBe(1);
  expect(n.streak.count).toBe(0);
  expect(n.score).toBe(Math.floor(n.stats.totalScore * 1.25));
});
test.each(SERVICES)('Merchant $id applies to persistent eligible identities', (service) => {
  const s = merchant(),
    targetIdentity =
      service.eligibleTargetKind === 'monster'
        ? 'clubs-2'
        : service.eligibleTargetKind === 'potion'
          ? 'hearts-3'
          : 'diamonds-3';
  const n = act(s, { type: 'SHOP_APPLY_SERVICE', serviceId: service.id, targetIdentity });
  expect(n.player.gold).toBe(100 - service.price);
  const m = act(n, { type: 'ADVANCE_FLOOR' });
  if (service.id === 'banish') expect(m.cards[targetIdentity]).toBeUndefined();
  else expect(m.cards[targetIdentity].enchantment).toBe(service.id);
});
test('Sharpen, Temper, Whetstone cap at 15 and Ward applies on equip', () => {
  const s = merchant(4);
  relics(s, ['whetstone']);
  s.persistentEnchantments['diamonds-10'] = 'temper';
  const n = act(act(s, { type: 'CHOOSE_CAMPFIRE', choice: 'sharpen' }), { type: 'ADVANCE_FLOOR' });
  expect(n.floorCounters.sharpenPending).toBe(true);
  const m = arrange(['diamonds-10', 'diamonds-3', 'clubs-4'], 'warden', ['whetstone']);
  m.floor = 5;
  m.floorCounters.sharpenPending = true;
  m.cards['diamonds-10'].enchantment = 'temper';
  m.cards['diamonds-3'].enchantment = 'ward';
  const a = equip(m, 'diamonds-10');
  expect(effectiveWeaponPower(a)).toBe(15);
  const b = equip(a, 'diamonds-3');
  expect(effectiveWeaponPower(b)).toBe(6);
  expect(b.player.guard).toBe(5);
});
test('Scout swap persists through reroll, confirm and Banish', () => {
  let s = act(merchant(), { type: 'CHOOSE_CAMPFIRE', choice: 'scout' });
  const order = [...s.scout!.fullDeckOrder];
  [order[0], order[7]] = [order[7], order[0]];
  s = act(s, { type: 'SCOUT_SWAP', indexA: 0, indexB: 7 });
  expect(validateAction(s, { type: 'SCOUT_SWAP', indexA: 0, indexB: 1, expectedRevision: s.revision })).toBe(
    'SCOUT_SWAP_USED',
  );
  s = act(act(s, { type: 'SCOUT_CONFIRM' }), { type: 'SHOP_REROLL' });
  s = act(s, { type: 'SHOP_APPLY_SERVICE', serviceId: 'banish', targetIdentity: 'clubs-2' });
  const n = act(s, { type: 'ADVANCE_FLOOR' });
  expect([...n.room!.cardIds, ...n.drawPile]).toEqual(order.filter((x) => x !== 'clubs-2'));
});
test('Merchant ring discounts, resale, exclusions, reroll costs and belt replacement', () => {
  let s = merchant();
  const o = s.shop!.relicOffers[0];
  o.definitionId = 'merchants-ring';
  o.basePrice = o.price = 6;
  s = act(s, { type: 'SHOP_BUY_RELIC', offerId: o.id });
  expect(rerollCost(s)).toBe(0);
  expect(s.shop!.relicOffers[1].price).toBe(s.shop!.relicOffers[1].basePrice - 2);
  s = act(s, { type: 'SHOP_REROLL' });
  const before = s.player.gold;
  s = act(s, { type: 'SHOP_SELL_RELIC', relicId: 'merchants-ring' });
  expect(s.player.gold).toBe(before + 3);
  for (const cost of [4, 6]) {
    expect(rerollCost(s)).toBe(cost);
    s = act(s, { type: 'SHOP_REROLL' });
    expect(s.shop!.relicOffers.map((x) => x.definitionId)).not.toContain('merchants-ring');
  }
  expect(validateAction(s, { type: 'SHOP_REROLL', expectedRevision: s.revision })).toBe('REROLL_LIMIT');
  s.belt = [
    { id: '1', definitionId: 'stone-skin' },
    { id: '2', definitionId: 'stone-skin' },
  ];
  const offerId = s.shop!.consumableOffers[0].id;
  expect(validateAction(s, { type: 'SHOP_BUY_CONSUMABLE', offerId, expectedRevision: s.revision })).toBe(
    'BELT_FULL',
  );
  expect(act(s, { type: 'SHOP_BUY_CONSUMABLE', offerId, replaceSlot: 1 }).belt[1]?.id).not.toBe('2');
  for (let i = 0; i < 60; i++)
    expect(
      merchant(4, String(i)).shop!.relicOffers.every(
        (r) => !['merchants-ring', 'usurers-purse'].includes(r.definitionId),
      ),
    ).toBe(true);
});
test('preview parity for all available actions, hidden next-room orders cannot affect preview', () => {
  const s = arrange(
    ['clubs-2', 'spades-2', 'clubs-3', 'spades-3', 'hearts-9', 'diamonds-5', 'clubs-8', 'clubs-9'],
    'cutpurse',
    ['master-key'],
  );
  const n = fight(fight(s, 'clubs-2'), 'spades-2');
  const a: GameAction = {
    type: 'RESOLVE_MONSTER',
    method: 'barehanded',
    cardId: 'clubs-3',
    expectedRevision: 2,
  };
  const preview = computeCardPreview(n, a);
  const permuted = draft(n);
  permuted.drawPile.reverse();
  expect(computeCardPreview(permuted, a)).toEqual(preview);
  for (const id of n.drawPile) expect(JSON.stringify(preview)).not.toContain(id);
  for (const state of [s, n, merchant(), act(merchant(), { type: 'CHOOSE_CAMPFIRE', choice: 'scout' })]) {
    for (const action of getLegalActions(state)) {
      const p = computeCardPreview(state, action),
        r = reduceGame(state, action);
      expect(p.legal && r.accepted).toBe(true);
      expect([p.hpAfter, p.guardAfter, p.goldDelta, p.scoreDelta, p.capAfter]).toEqual([
        r.state.player.hp,
        r.state.player.guard,
        r.state.player.gold - state.player.gold,
        r.state.score - state.score,
        r.state.player.weapon?.cap ?? null,
      ]);
    }
  }
});
test('idempotent awards, all class unlocks, Blood Money and Blood Moon', () => {
  const s = arrange(['clubs-2']);
  s.floor = 5;
  s.activeBossId = s.bossSchedule[4];
  s.stake = 'blood-moon';
  for (const c of FLOORS[4].cards) {
    if (!s.cards[c.id]) {
      s.cards[c.id] = { ...c };
      s.discardPile.push(c.id);
    }
  }
  const n = fight(s, 'clubs-2');
  Object.assign(n.stats, {
    barehandedKills: 8,
    actualHpRestored: 40,
    roomsAvoided: 5,
    goldFromBarehanded: 6,
    bossesDefeated: BOSS_POOLS[4],
    relicsDiscovered: RELICS.map((x) => x.id) as RelicId[],
    floorScores: [100, 100, 100, 100, 100],
  });
  n.score = Math.floor(n.stats.totalScore * 1.25);
  const p = applyCompletedRun(createDefaultProfile(), n);
  expect(p.unlockedClasses).toEqual(
    expect.arrayContaining(['warden', 'pugilist', 'apothecary', 'cutpurse', 'gambler']),
  );
  expect(p.achievements).toEqual(
    expect.arrayContaining(['blood-money', 'blood-moon-rising', 'the-collector', 'master-of-the-crypt']),
  );
  expect(applyCompletedRun(p, n)).toBe(p);
});
