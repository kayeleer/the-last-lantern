import { expect, test } from 'vitest';
import { STAKES } from '../../src/content';
import {
  applyCompletedRun,
  archetypeCount,
  assertRunInvariants,
  computeCardPreview,
  createDefaultProfile,
  createRun,
  effectiveWeaponPower,
  hasSet,
  maxGuardFor,
  reduceGame,
  rerollCost,
  validateAction,
} from '../../src/engine';
import { draft, Tx } from '../../src/engine/internal';
import { openShop } from '../../src/engine/economy/shop';
import { openShrine } from '../../src/engine/rules/shrines';
import { FLOORS } from '../../src/content';
import {
  createEnvelope,
  createMemoryStorage,
  defaultSettings,
  importRun,
  importSave,
  loadActiveRun,
  loadProfile,
  STORAGE_KEYS as keys,
} from '../../src/persistence';
import { buildChallengeUrl, parseChallengeUrl } from '../../src/ui/shareUrl';
import { act, arrange, avoid, drink, equip, fight, merchant, relics } from './fixtures';

test('Archetype 2-set and 3-set bonuses fire cleanly across all 5 archetypes', () => {
  // Brawler 2/3: rank 6+ barehanded kill grants +1 guard; 3-set reduces barehanded dmg by 1
  const br0 = arrange(['clubs-6', 'clubs-4'], 'warden', [
    'brass-knuckles',
    'pit-fighters-belt',
    'red-ledger',
  ]);
  br0.player.guard = 0;
  br0.player.hp = 15;
  expect(archetypeCount(br0, 'brawler')).toBe(3);
  expect(hasSet(br0, 'brawler', 2)).toBe(true);
  expect(hasSet(br0, 'brawler', 3)).toBe(true);
  const br1 = fight(br0, 'clubs-6', 'barehanded');
  // 6 - brass(1) - set3(1) = 4 dmg -> 11 HP; pit-fighters-belt(1) + set2(1) = 2 guard; red-ledger +2g
  expect(br1.player.hp).toBe(11);
  expect(br1.player.guard).toBe(2);

  // Chain-Smith 2/3: Dungeon weapon +1 power; every 3rd armed kill heals 2 HP
  const cs0 = arrange(['diamonds-4', 'clubs-2', 'clubs-3', 'clubs-4'], 'warden', [
    'whetstone',
    'sword-knot',
    'forgemasters-tongs',
  ]);
  const cs1 = equip(cs0, 'diamonds-4');
  // base 4 + whetstone 1 + chain-smith 2-set 1 = 6
  expect(effectiveWeaponPower(cs1)).toBe(6);
  cs1.player.hp = 10;
  const cs2 = fight(fight(fight(cs1, 'clubs-4'), 'clubs-3'), 'clubs-2');
  expect(cs2.player.hp).toBe(12);

  // Blood Alchemist 2/3: 3-set adds +1 heal; 2-set pays +2g on first overheal per floor
  const al0 = arrange(['hearts-5', 'hearts-5'], 'warden', [
    'distillers-coil',
    'blood-chalice',
    'copper-flask',
  ]);
  al0.player.hp = 19;
  const al1 = drink(al0, 'hearts-5');
  expect(al1.player.hp).toBe(20);
  expect(al1.player.gold).toBe(al0.player.gold + 3); // copper-flask(1) + alchemist 2-set(2)

  // Shadow Scoundrel 2/3: 2-set grants +2 guard on first Avoid
  const sh0 = arrange(['clubs-2', 'clubs-3', 'clubs-4', 'clubs-5', 'clubs-6'], 'warden', [
    'thiefs-lantern',
    'smoke-stained-cloak',
    'marked-coin',
  ]);
  sh0.player.guard = 0;
  const sh1 = avoid(sh0);
  // smoke-stained-cloak(2) + shadow 2-set(2) = 4
  expect(sh1.player.guard).toBe(4);

  // Gilded Gambler 2/3: 2-set grants +1 free reroll; 3-set grants +1g on clean kills
  const gm = merchant();
  relics(gm, ['merchants-ring', 'golden-fang', 'usurers-purse']);
  expect(rerollCost(gm)).toBe(0);
  const gm1 = act(gm, { type: 'SHOP_REROLL' });
  expect(rerollCost(gm1)).toBe(0);
  const gm2 = act(gm1, { type: 'SHOP_REROLL' });
  expect(rerollCost(gm2)).toBeGreaterThan(0);

  const gg0 = arrange(['clubs-3', 'spades-3'], 'warden', [
    'merchants-ring',
    'golden-fang',
    'usurers-purse',
  ]);
  const gg1 = fight(gg0, 'clubs-3');
  expect(gg1.player.gold).toBe(gg0.player.gold + 1);
});

test('Hexblade and Gambler classes apply Serrated starter, Runic Chisel discount, +5g, and Loaded Die', () => {
  const hex = createRun({ mode: 'descent', classId: 'hexblade', seed: 'HEX' });
  expect(hex.player.hp).toBe(17);
  expect(hex.player.weapon?.enchantment).toBe('serrate');
  assertRunInvariants(hex);

  const hexShop = arrange(['clubs-2'], 'hexblade');
  hexShop.player.gold = 50;
  hexShop.drawPile = [];
  hexShop.room = null;
  openShop(new Tx(hexShop));
  expect(hexShop.shop!.serviceOffers.find((o) => o.serviceId === 'temper')!.price).toBe(3);
  expect(hexShop.shop!.serviceOffers.find((o) => o.serviceId === 'banish')!.price).toBe(8);
  const win1 = fight(arrange(['clubs-2'], 'hexblade'), 'clubs-2');
  expect(win1.player.weapon?.cap).toBeNull(); // Serrate preserved cap!

  // Gambler +5g & Loaded Die reroll preserves consecutiveAvoids
  const gam = createRun({ mode: 'descent', classId: 'gambler', seed: 'GAMBLE' });
  expect(gam.player.gold).toBe(8);
  expect(gam.player.keepsakeId).toBe('loaded-die');
  const gaol = draft(gam);
  gaol.activeBossId = 'gaoler';
  expect(validateAction(gaol, { type: 'AVOID_ROOM', expectedRevision: gaol.revision })).toBe(
    'AVOID_BOSS_FORBIDDEN',
  );
  expect(validateAction(gaol, { type: 'USE_KEEPSAKE_REROLL_ROOM', expectedRevision: gaol.revision })).toBeNull();
  const afterDie = act(gaol, { type: 'USE_KEEPSAKE_REROLL_ROOM' });
  expect(afterDie.floorCounters.loadedDieUsed).toBe(true);
  expect(afterDie.stats.roomsAvoided).toBe(0);
  expect(validateAction(afterDie, { type: 'USE_KEEPSAKE_REROLL_ROOM', expectedRevision: afterDie.revision })).toBe(
    'EXCHANGE_ALREADY_USED',
  );
});

test('5-tier Lantern Stakes enforce economy, 4th boss, guard cap 8, and +1 F4+ damage', () => {
  expect(STAKES.map((s) => s.scoreMultiplier)).toEqual([1.0, 1.25, 1.4, 1.55, 1.75]);

  const hollow = createRun({ mode: 'descent', stake: 'hollow-purse', seed: 'STAKE-3' });
  expect(hollow.player.gold).toBe(0);
  expect(hollow.player.hp).toBe(18);
  assertRunInvariants(hollow);

  const crypt = createRun({ mode: 'descent', stake: 'cursed-crypt', seed: 'STAKE-4' });
  expect(crypt.bossSchedule.filter(Boolean)).toHaveLength(4);
  expect(crypt.bossSchedule[2]).not.toBeNull();
  assertRunInvariants(crypt);

  const flame = createRun({ mode: 'descent', stake: 'dying-flame', seed: 'STAKE-5' });
  expect(maxGuardFor(flame)).toBe(8);
  const f4 = arrange(['clubs-5'], 'warden');
  f4.stake = 'dying-flame';
  f4.floor = 4;
  f4.player.weapon = null;
  f4.player.guard = 10;
  const f4Tx = new Tx(f4);
  f4Tx.guard(5, 'stone-skin');
  expect(f4.player.guard).toBe(8);
  const prev = computeCardPreview(f4, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-5',
    method: 'barehanded',
    expectedRevision: f4.revision,
  });
  expect(prev.triggers.some((t) => t.sourceId === 'dying-flame' && t.delta === 1)).toBe(true);
});

test('Elite monsters spawn on Floors 3+ and grant combat modifiers and bounties', () => {
  const f3 = createRun({ mode: 'descent', seed: 'ELITE-TEST' });
  expect(Object.values(f3.cards).some((c) => c.elite !== null)).toBe(false);

  const base = arrange(['clubs-8', 'spades-8', 'clubs-9'], 'warden');
  base.floor = 3;
  base.cards['clubs-8'] = { ...base.cards['clubs-8'], elite: 'armored' };
  base.cards['spades-8'] = { ...base.cards['spades-8'], elite: 'hoarder' };
  base.cards['clubs-9'] = { ...base.cards['clubs-9'], elite: 'frenzied' };
  base.player.guard = 0;
  base.player.hp = 20;
  // Armed vs Armored clubs-8 with power 4: 8 - 4 + 2 = 6 dmg, then +3 guard bounty
  const afterArmored = fight(base, 'clubs-8', 'armed');
  expect(afterArmored.player.hp).toBe(14);
  expect(afterArmored.player.guard).toBe(3);

  // Barehanded vs Hoarder spades-8: 8 + 1 = 9 dmg (-3 guard -> 6 HP dmg), +4g bounty
  const afterHoarder = fight(afterArmored, 'spades-8', 'barehanded');
  expect(afterHoarder.player.gold).toBe(afterArmored.player.gold + 4);

  // Barehanded vs Frenzied clubs-9 with open belt slot drops a consumable without leaking it in preview
  afterHoarder.player.hp = 15;
  const prev = computeCardPreview(afterHoarder, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-9',
    method: 'barehanded',
    expectedRevision: afterHoarder.revision,
  });
  expect(JSON.stringify(prev)).not.toContain('stone-skin');
  const afterFrenzied = reduceGame(afterHoarder, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-9',
    method: 'barehanded',
    expectedRevision: afterHoarder.revision,
  }).state;
  expect(afterFrenzied.belt.some(Boolean)).toBe(true);
});

test('Mid-floor Shrines validate options, resolve safely, and return to playing', () => {
  const s = arrange(FLOORS[0].cards.slice(0, 8).map((c) => c.id));
  for (const c of FLOORS[0].cards) {
    if (!s.cards[c.id]) {
      s.cards[c.id] = { ...c };
      s.discardPile.push(c.id);
    }
  }
  s.room!.committedRoomNumber = 2;
  openShrine(new Tx(s));
  s.room!.committedRoomNumber = 3;
  expect(s.phase).toBe('shrine');
  expect(s.shrine).not.toBeNull();
  assertRunInvariants(s);
  expect(validateAction(s, { type: 'CHOOSE_SHRINE', option: 'leave', expectedRevision: s.revision })).toBeNull();
  const left = act(s, { type: 'CHOOSE_SHRINE', option: 'leave' });
  expect(left.phase).toBe('playing');
  expect(left.shrine).toBeNull();
  assertRunInvariants(left);

  // Verify reducer does NOT open Shrine on Room 3 card 1, and DOES open between Room 3 and Room 4.
  const r3 = arrange(FLOORS[0].cards.slice(0, 8).map((c) => c.id));
  for (const c of FLOORS[0].cards) {
    if (!r3.cards[c.id]) {
      r3.cards[c.id] = { ...c };
      r3.discardPile.push(c.id);
    }
  }
  r3.player.hp = 20;
  r3.player.guard = 10;
  r3.room!.committedRoomNumber = 2;
  const pickCard = (st: typeof r3) => st.room!.cardIds[0];
  const resolveOne = (st: typeof r3) => {
    const id = pickCard(st);
    const kind = st.cards[id].kind;
    return kind === 'monster'
      ? fight(st, id, 'barehanded')
      : kind === 'weapon'
        ? equip(st, id)
        : drink(st, id);
  };
  const c1 = resolveOne(r3);
  expect(c1.phase).toBe('playing');
  expect(c1.room?.committedRoomNumber).toBe(3);
  expect(c1.room?.committed).toBe(true);
  const c2 = resolveOne(c1);
  expect(c2.phase).toBe('playing');
  const c3 = resolveOne(c2);
  expect(c3.phase).toBe('shrine');
  expect(c3.room?.committed).toBe(false);
});

test('Seed Challenge URL round-trip validates parameters and rejects invalid inputs', () => {
  const url = buildChallengeUrl({
    mode: 'descent',
    seed: 'race 2026',
    classId: 'gambler',
    stake: 'dying-flame',
  });
  const parsed = parseChallengeUrl(new URL(url).search);
  expect(parsed).toEqual({
    mode: 'descent',
    seed: 'RACE 2026',
    classId: 'gambler',
    stake: 'dying-flame',
  });
  expect(parseChallengeUrl('?mode=daily-descent&seed=2026-12-19')).toBeNull();
  expect(parseChallengeUrl('?mode=challenge&seed=ABC')).toBeNull();
  expect(parseChallengeUrl('?mode=challenge&seed=ABC&challenge=iron-vow')).toMatchObject({
    mode: 'challenge',
    seed: 'ABC',
    challengeId: 'iron-vow',
    stake: 'torchlight',
  });
});

test('lossless v2 to v3 migration upgrades profiles, runs, cards, and floorCounters', () => {
  const db = createMemoryStorage();
  const baseProfile = createDefaultProfile();
  const {
    highestStakeByClass: _hs,
    bestScoreByClass: _bc,
    bestScoreByChallenge: _bch,
    ...v2Profile
  } = baseProfile;
  const v2ProfileWithData = { ...v2Profile, embers: 77 };
  db.setItem(keys.profile, JSON.stringify(createEnvelope(v2ProfileWithData)));
  const loaded = loadProfile(db);
  expect(loaded.embers).toBe(77);
  expect(loaded.highestStakeByClass).toEqual({});
  expect(loaded.bestScoreByClass).toEqual({});
  expect(loaded.bestScoreByChallenge).toEqual({});

  // Explicit null must be rejected
  db.setItem(keys.profile, JSON.stringify(createEnvelope({ ...v2ProfileWithData, highestStakeByClass: null })));
  expect(loadProfile(db).embers).toBe(0);

  // Legacy recentRuns backfill highestStakeByClass and bestScoreByClass when fields are absent
  const legacyWin = {
    id: 'leg-win-1',
    finishedAt: '2026-12-01T00:00:00.000Z',
    mode: 'descent' as const,
    challengeId: null,
    isEndless: false,
    stake: 'blood-moon' as const,
    classId: 'warden' as const,
    seed: 'LEG-BM',
    floorReached: 5,
    outcome: 'victory' as const,
    score: 1234,
    relics: [],
  };
  db.setItem(
    keys.profile,
    JSON.stringify(createEnvelope({ ...v2ProfileWithData, recentRuns: [legacyWin] })),
  );
  const backfilled = loadProfile(db);
  expect(backfilled.highestStakeByClass.warden).toBe('blood-moon');
  expect(backfilled.bestScoreByClass.warden).toBe(1234);

  // Strip v3 fields from a RunState
  const v3Run = createRun({ mode: 'descent', seed: 'V2-MIGRATE' });
  const { shrine: _sh, ...noShrine } = v3Run;
  const {
    loadedDieUsed: _ld,
    alchemistSetGoldUsed: _as,
    shadowSetGuardUsed: _ss,
    gamblerSetGoldUsed: _gs,
    shrineVisited: _sv,
    ...v2Counters
  } = v3Run.floorCounters;
  const v2Cards = Object.fromEntries(
    Object.entries(v3Run.cards).map(([id, card]) => {
      const { elite: _el, ...rest } = card;
      return [id, rest];
    }),
  );
  const v2RunPayload = { ...noShrine, floorCounters: v2Counters, cards: v2Cards };
  const rawV2Run = JSON.stringify(createEnvelope(v2RunPayload));
  db.setItem(keys.activeRun, rawV2Run);
  expect(loadActiveRun(db).status).toBe('ok');
  expect(loadActiveRun(db).state?.shrine).toBeNull();
  expect(importRun(rawV2Run)?.floorCounters.shrineVisited).toBe(false);

  const bundleRaw = JSON.stringify(
    createEnvelope({
      settings: defaultSettings,
      profile: v2ProfileWithData,
      history: [],
      activeRun: v2RunPayload,
    }),
  );
  const targetDb = createMemoryStorage();
  expect(importSave(bundleRaw, targetDb).ok).toBe(true);
  expect(loadProfile(targetDb).embers).toBe(77);

  // Meta records track highestStakeByClass and bestScoreByClass on valid wins
  const winBase = arrange(['clubs-2'], 'warden');
  winBase.seed = 'RECORDS-TEST';
  winBase.stake = 'blood-moon';
  for (const c of FLOORS[4].cards) {
    if (!winBase.cards[c.id]) {
      winBase.cards[c.id] = { ...c };
      winBase.discardPile.push(c.id);
    }
  }
  winBase.floor = 5;
  winBase.activeBossId = winBase.bossSchedule[4];
  winBase.stats.floorScores = [100, 100, 100, 100];
  winBase.stats.totalScore = 400;
  winBase.score = 400;
  const validWin = fight(winBase, 'clubs-2', 'armed');
  assertRunInvariants(validWin);
  const updated = applyCompletedRun(createDefaultProfile(), validWin);
  expect(updated.highestStakeByClass.warden).toBe('blood-moon');
  expect(updated.bestScoreByClass.warden).toBe(validWin.score);
  expect(updated.unlockedClasses).toContain('gambler');
});
