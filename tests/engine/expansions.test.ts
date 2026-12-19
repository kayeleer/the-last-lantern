import { expect, test } from 'vitest';
import { CHALLENGE_BY_ID, FLOORS } from '../../src/content';
import {
  applyCompletedRun,
  assertRunInvariants,
  computeCardPreview,
  createDefaultProfile,
  createRun,
  dailyDescentClass,
  effectiveWeaponPower,
  endlessDamageBonus,
  reduceGame,
  validateAction,
  type RunState,
} from '../../src/engine';
import { draft } from '../../src/engine/internal';
import {
  createEnvelope,
  createMemoryStorage,
  defaultSettings,
  importRun,
  importSave,
  loadActiveRun,
  loadHistory,
  loadProfile,
  STORAGE_KEYS as keys,
} from '../../src/persistence';
import { arrange, drink, fight } from './fixtures';

function buildFloor5Victory(seed = 'ENDLESS-SEED'): RunState {
  const s = arrange(['clubs-2'], 'warden');
  s.seed = seed;
  for (const c of FLOORS[4].cards) {
    if (!s.cards[c.id]) {
      s.cards[c.id] = { ...c };
      s.discardPile.push(c.id);
    }
  }
  s.floor = 5;
  s.activeBossId = s.bossSchedule[4];
  s.stats.floorScores = [100, 100, 100, 100];
  s.stats.totalScore = 400;
  s.score = 400;
  const win = fight(s, 'clubs-2', 'armed');
  assertRunInvariants(win);
  expect(win.phase).toBe('victory');
  return win;
}

test('Endless Descent continues past Floor 5, scales depth damage, and avoids double-counting wins', () => {
  const win = buildFloor5Victory('ENDLESS-TEST');
  const pAfterWin = applyCompletedRun(createDefaultProfile(), win);
  expect(pAfterWin.totalRuns).toBe(1);
  expect(pAfterWin.descentWins).toBe(1);

  expect(validateAction(win, { type: 'ENTER_ENDLESS', expectedRevision: win.revision })).toBeNull();
  const shopRes = reduceGame(win, { type: 'ENTER_ENDLESS', expectedRevision: win.revision });
  expect(shopRes.accepted).toBe(true);
  const shop = shopRes.state;
  expect(shop.isEndless).toBe(true);
  expect(shop.outcome).toBeNull();
  expect(shop.phase).toBe('shop');
  expect(shop.bossSchedule).toHaveLength(6);
  expect(shop.bossSchedule[5]).not.toBe(win.activeBossId);
  assertRunInvariants(shop);

  const floor6Res = reduceGame(shop, { type: 'ADVANCE_FLOOR', expectedRevision: shop.revision });
  expect(floor6Res.accepted).toBe(true);
  const floor6 = floor6Res.state;
  expect(floor6.floor).toBe(6);
  expect(floor6.phase).toBe('playing');
  expect(floor6.activeBossId).toBe(shop.bossSchedule[5]);
  expect(endlessDamageBonus(floor6)).toBe(1);
  assertRunInvariants(floor6);

  // Confirm Endless depth bonus increases combat damage on Floor 6.
  const monsterId = floor6.room!.cardIds.find((id) => floor6.cards[id].kind === 'monster')!;
  const preview = computeCardPreview(floor6, {
    type: 'RESOLVE_MONSTER',
    cardId: monsterId,
    method: 'barehanded',
    expectedRevision: floor6.revision,
  });
  expect(preview.triggers.some((t) => t.sourceId === 'endless-depth' && t.delta === 1)).toBe(true);

  // Simulate Floor 7 Endless defeat and confirm profile does not double-count totalRuns or descentWins.
  const d7 = draft(floor6);
  d7.floor = 7;
  d7.bossSchedule.push(d7.bossSchedule[4] === 'gaoler' ? 'rust-king' : 'gaoler');
  d7.activeBossId = d7.bossSchedule[6];
  d7.stats.floorScores = [100, 100, 100, 100, 100, 100];
  d7.stats.totalScore = 600;
  d7.score = 600;
  d7.player.hp = 1;
  d7.player.guard = 0;
  d7.room = { ...d7.room!, cardIds: [monsterId], isTerminalRoom: true, requiredResolutions: 1, resolvedInRoom: 0 };
  d7.drawPile = [];
  d7.discardPile = Object.keys(d7.cards).filter(
    (id) => id !== monsterId && id !== d7.player.weapon?.cardId && !(d7.player.weapon?.slainMonsters ?? []).includes(id),
  );
  const endlessDefeat = fight(d7, monsterId, 'barehanded');
  expect(endlessDefeat.outcome).toBe('defeat');
  expect(endlessDefeat.isEndless).toBe(true);
  assertRunInvariants(endlessDefeat);

  const pAfterEndless = applyCompletedRun(pAfterWin, endlessDefeat);
  expect(pAfterEndless.totalRuns).toBe(1);
  expect(pAfterEndless.descentWins).toBe(1);
  expect(pAfterEndless.descentBestScore).toBe(pAfterWin.descentBestScore);
  expect(pAfterEndless.endlessBestFloor).toBe(7);
  expect(pAfterEndless.endlessBestScore).toBe(endlessDefeat.score);
  expect(pAfterEndless.embers).toBeGreaterThanOrEqual(pAfterWin.embers + 20);
  expect(pAfterEndless.recentRuns[0]).toMatchObject({ isEndless: true, floorReached: 7, outcome: 'defeat' });
});

test('Daily Descent assigns deterministic hero class and records single ranked UTC result', () => {
  const seed = '2026-12-19';
  const expectedClass = dailyDescentClass(seed);
  const r1 = createRun({ mode: 'daily-descent', seed, classId: 'cutpurse', stake: 'blood-moon' });
  expect(r1.mode).toBe('daily-descent');
  expect(r1.player.classId).toBe(expectedClass);
  expect(r1.stake).toBe('torchlight');
  assertRunInvariants(r1);

  const d = draft(r1);
  d.floor = 1;
  d.player.hp = 1;
  d.player.guard = 0;
  const monsterId = d.room!.cardIds.find((id) => d.cards[id].kind === 'monster') ?? d.drawPile.find((id) => d.cards[id].kind === 'monster')!;
  if (!d.room!.cardIds.includes(monsterId)) {
    const out = d.room!.cardIds[0];
    d.room!.cardIds = [monsterId, ...d.room!.cardIds.slice(1)];
    d.drawPile = d.drawPile.filter((id) => id !== monsterId);
    d.drawPile.push(out);
  }
  const res = reduceGame(d, {
    type: 'RESOLVE_MONSTER',
    cardId: monsterId,
    method: 'barehanded',
    expectedRevision: d.revision,
  });
  expect(res.accepted).toBe(true);
  expect(res.state.outcome).toBe('defeat');
  const p1 = applyCompletedRun(createDefaultProfile(), res.state);
  expect(p1.dailyDescentResults[seed]).toMatchObject({
    seed,
    classId: expectedClass,
    outcome: 'defeat',
    floorReached: 1,
  });
  expect(p1.embers).toBeGreaterThanOrEqual(15);
  const p2 = applyCompletedRun(p1, res.state);
  expect(p2).toBe(p1);
});

test('all four Challenge Runs enforce unique modifiers, multipliers, and completion rewards', () => {
  // Dry Well: heart cards restore 0 HP
  const dry = arrange(['hearts-9'], 'warden');
  for (const c of FLOORS[0].cards) {
    if (!dry.cards[c.id]) {
      dry.cards[c.id] = { ...c };
      dry.discardPile.push(c.id);
    }
  }
  dry.seed = 'DRY';
  dry.mode = 'challenge';
  dry.challengeId = 'dry-well';
  dry.player.hp = 5;
  const afterDry = drink(dry, 'hearts-9');
  expect(afterDry.player.hp).toBe(5);
  assertRunInvariants(afterDry);

  // Cursed Vault: 5 distinct bosses across floors 1-5
  const vault = createRun({ mode: 'challenge', challengeId: 'cursed-vault', seed: 'VAULT' });
  expect(vault.bossSchedule).toHaveLength(5);
  expect(new Set(vault.bossSchedule).size).toBe(5);
  expect(vault.activeBossId).toBe(vault.bossSchedule[0]);
  assertRunInvariants(vault);

  // Glass Lantern: 12 max HP and +3 weapon power (including starter weapons)
  const glass = createRun({ mode: 'challenge', challengeId: 'glass-lantern', classId: 'warden', seed: 'GLASS' });
  expect(glass.player.maxHp).toBe(12);
  expect(glass.player.hp).toBe(12);
  expect(effectiveWeaponPower(glass)).toBe(glass.player.weapon!.basePower + 3);
  assertRunInvariants(glass);

  // Iron Vow: Avoid forbidden & strict (<) cap
  const iron = createRun({ mode: 'challenge', challengeId: 'iron-vow', classId: 'warden', seed: 'IRON' });
  expect(validateAction(iron, { type: 'AVOID_ROOM', expectedRevision: iron.revision })).toBe(
    'AVOID_NOT_ALLOWED',
  );
  const ironCap = draft(iron);
  ironCap.player.weapon = { ...ironCap.player.weapon!, cap: 7 };
  expect(
    validateAction(ironCap, {
      type: 'RESOLVE_MONSTER',
      cardId: 'clubs-7',
      method: 'armed',
      expectedRevision: ironCap.revision,
    }),
  ).not.toBeNull();
  assertRunInvariants(iron);

  // Challenge victory awards multiplier + first-clear bonus Embers
  const cWin = draft(buildFloor5Victory('CHAL-WIN'));
  const mut = cWin as unknown as { mode: RunState['mode']; challengeId: RunState['challengeId'] };
  mut.mode = 'challenge';
  mut.challengeId = 'iron-vow';
  cWin.score = Math.floor(cWin.stats.totalScore * CHALLENGE_BY_ID['iron-vow'].scoreMultiplier);
  assertRunInvariants(cWin);
  const p = applyCompletedRun(createDefaultProfile(), cWin);
  expect(p.completedChallenges).toEqual(['iron-vow']);
  expect(p.embers).toBeGreaterThanOrEqual(CHALLENGE_BY_ID['iron-vow'].bonusEmbers);
});

test('lossless v1 to v2 profile and history migration fills defaults and rejects tampering', () => {
  const db = createMemoryStorage();
  const base = createDefaultProfile();
  const legacyRecord = {
    id: 'run-1',
    finishedAt: '2026-12-01T00:00:00.000Z',
    mode: 'classic' as const,
    stake: 'torchlight' as const,
    classId: null,
    seed: 'LEGACY-1',
    floorReached: 1,
    outcome: 'victory' as const,
    score: 20,
    relics: [],
  };
  const {
    endlessBestFloor: _eb,
    endlessBestScore: _es,
    dailyDescentResults: _dd,
    completedChallenges: _cc,
    ...v1Fields
  } = base;
  const v1Profile = {
    ...v1Fields,
    embers: 42,
    classicWins: 1,
    totalRuns: 1,
    recentRuns: [legacyRecord],
  };
  db.setItem(keys.profile, JSON.stringify(createEnvelope(v1Profile)));
  db.setItem(keys.history, JSON.stringify(createEnvelope([legacyRecord])));

  const loaded = loadProfile(db);
  expect(loaded.embers).toBe(42);
  expect(loaded.classicWins).toBe(1);
  expect(loaded.endlessBestFloor).toBe(0);
  expect(loaded.endlessBestScore).toBeNull();
  expect(loaded.dailyDescentResults).toEqual({});
  expect(loaded.completedChallenges).toEqual([]);
  expect(loaded.recentRuns[0]).toMatchObject({ id: 'run-1', challengeId: null, isEndless: false });

  const loadedHistory = loadHistory(db);
  expect(loadedHistory[0]).toMatchObject({ id: 'run-1', challengeId: null, isEndless: false });

  // Tampered checksum must be rejected even if fields are otherwise valid.
  db.setItem(keys.profile, JSON.stringify(createEnvelope(v1Profile)).replace('"embers":42', '"embers":999'));
  expect(loadProfile(db).embers).toBe(0);

  // Explicit null for non-nullable v2 fields must be rejected (not repaired).
  const nullEndless = { ...v1Profile, endlessBestFloor: null };
  db.setItem(keys.profile, JSON.stringify(createEnvelope(nullEndless)));
  expect(loadProfile(db).embers).toBe(0);

  // v1 mid-run activeRun, importRun, and importSave all migrate cleanly.
  const v2Run = createRun({ mode: 'descent', seed: 'V1-MIDRUN' });
  const { challengeId: _c, isEndless: _e, ...v1Run } = v2Run;
  const v1RunRaw = JSON.stringify(createEnvelope(v1Run));
  db.setItem(keys.activeRun, v1RunRaw);
  const loadedRun = loadActiveRun(db);
  expect(loadedRun.status).toBe('ok');
  expect(loadedRun.state).toMatchObject({ seed: 'V1-MIDRUN', challengeId: null, isEndless: false });
  expect(importRun(v1RunRaw)).toMatchObject({ seed: 'V1-MIDRUN', challengeId: null, isEndless: false });

  const v1BundleRaw = JSON.stringify(
    createEnvelope({
      settings: defaultSettings,
      profile: v1Profile,
      history: [legacyRecord],
      activeRun: v1Run,
    }),
  );
  const targetDb = createMemoryStorage();
  expect(importSave(v1BundleRaw, targetDb).ok).toBe(true);
  expect(loadProfile(targetDb).embers).toBe(42);
  expect(loadActiveRun(targetDb).state).toMatchObject({
    seed: 'V1-MIDRUN',
    challengeId: null,
    isEndless: false,
  });
});

test('capDropLostCardIds tracks visible lockouts across caps, relics, breaks, and concealment', () => {
  // 1. Standard cap drop
  const std0 = arrange(['diamonds-10', 'clubs-4', 'clubs-7', 'spades-8'], 'warden');
  const std = reduceGame(std0, { type: 'EQUIP_WEAPON', cardId: 'diamonds-10', expectedRevision: std0.revision }).state;
  const stdPrev = computeCardPreview(std, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-4',
    method: 'armed',
    expectedRevision: std.revision,
  });
  expect([...stdPrev.capDropLostCardIds].sort()).toEqual(['clubs-7', 'spades-8']);

  // 2. Rust King / Iron Vow strict (<) cap
  const rust0 = arrange(['diamonds-10', 'clubs-7', 'spades-7', 'clubs-6'], 'warden');
  rust0.activeBossId = 'rust-king';
  const rust = reduceGame(rust0, { type: 'EQUIP_WEAPON', cardId: 'diamonds-10', expectedRevision: rust0.revision }).state;
  const rustPrev = computeCardPreview(rust, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-7',
    method: 'armed',
    expectedRevision: rust.revision,
  });
  expect(rustPrev.capDropLostCardIds).toEqual(['spades-7']);

  const iron0 = arrange(['diamonds-10', 'clubs-7', 'spades-7', 'clubs-6'], 'warden');
  iron0.mode = 'challenge';
  iron0.challengeId = 'iron-vow';
  const iron = reduceGame(iron0, { type: 'EQUIP_WEAPON', cardId: 'diamonds-10', expectedRevision: iron0.revision }).state;
  const ironPrev = computeCardPreview(iron, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-7',
    method: 'armed',
    expectedRevision: iron.revision,
  });
  expect(ironPrev.capDropLostCardIds).toEqual(['spades-7']);

  // 3. Forgemaster's Tongs cap floor 8
  const tongs0 = arrange(['diamonds-10', 'clubs-3', 'clubs-8', 'spades-9'], 'warden', ['forgemasters-tongs']);
  const tongs = reduceGame(tongs0, { type: 'EQUIP_WEAPON', cardId: 'diamonds-10', expectedRevision: tongs0.revision }).state;
  const tongsPrev = computeCardPreview(tongs, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-3',
    method: 'armed',
    expectedRevision: tongs.revision,
  });
  expect(tongsPrev.capAfter).toBe(8);
  expect(tongsPrev.capDropLostCardIds).toEqual(['spades-9']);

  // 4. Unbroken Edge / Serrate preservation returns empty array
  const edge0 = arrange(['diamonds-10', 'clubs-4', 'clubs-9', 'spades-10'], 'warden', ['the-unbroken-edge']);
  const edge = reduceGame(edge0, { type: 'EQUIP_WEAPON', cardId: 'diamonds-10', expectedRevision: edge0.revision }).state;
  const edgePrev = computeCardPreview(edge, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-4',
    method: 'armed',
    expectedRevision: edge.revision,
  });
  expect(edgePrev.capDropLostCardIds).toEqual([]);

  const serrate0 = arrange(['diamonds-10', 'clubs-4', 'clubs-9', 'spades-10'], 'warden');
  serrate0.cards['diamonds-10'] = { ...serrate0.cards['diamonds-10'], enchantment: 'serrate' };
  const serrate = reduceGame(serrate0, {
    type: 'EQUIP_WEAPON',
    cardId: 'diamonds-10',
    expectedRevision: serrate0.revision,
  }).state;
  const serratePrev = computeCardPreview(serrate, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-4',
    method: 'armed',
    expectedRevision: serrate.revision,
  });
  expect(serratePrev.capDropLostCardIds).toEqual([]);

  // 5. Hollow King weapon break locks out all visible armed-legal monsters
  const hollow0 = arrange(['diamonds-10', 'clubs-4', 'clubs-6', 'spades-12'], 'warden');
  hollow0.activeBossId = 'hollow-king';
  const hollow = reduceGame(hollow0, {
    type: 'EQUIP_WEAPON',
    cardId: 'diamonds-10',
    expectedRevision: hollow0.revision,
  }).state;
  const hollowPrev = computeCardPreview(hollow, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-4',
    method: 'armed',
    expectedRevision: hollow.revision,
  });
  expect(hollowPrev.weaponBreaks).toBe(true);
  expect([...hollowPrev.capDropLostCardIds].sort()).toEqual(['clubs-6', 'spades-12']);

  // 6. Veiled Widow concealment non-leakage & hidden-target rejection
  const widow0 = arrange(['diamonds-10', 'clubs-4', 'clubs-7', 'spades-9', 'hearts-3'], 'warden');
  widow0.activeBossId = 'veiled-widow';
  widow0.room = { ...widow0.room!, concealedCardId: 'spades-9' };
  const widowEquipped = reduceGame(widow0, {
    type: 'EQUIP_WEAPON',
    cardId: 'diamonds-10',
    expectedRevision: widow0.revision,
  }).state;
  // Note: equipping lifts the Veil, so re-conceal in a draft copy to verify preview projection safety directly.
  const widow = draft(widowEquipped);
  widow.room = { ...widow.room!, concealedCardId: 'spades-9' };
  const widowPrev = computeCardPreview(widow, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-4',
    method: 'armed',
    expectedRevision: widow.revision,
  });
  expect(widowPrev.capDropLostCardIds).toEqual(['clubs-7']);
  expect(widowPrev.capDropLostCardIds).not.toContain('spades-9');

  const hiddenReject = computeCardPreview(widow, {
    type: 'RESOLVE_MONSTER',
    cardId: 'spades-9',
    method: 'armed',
    expectedRevision: widow.revision,
  });
  expect(hiddenReject.legal).toBe(false);
  expect(hiddenReject.capDropLostCardIds).toEqual([]);

  // 7. Quicksilver Hilt extends reach by +2 so clubs-9 stays legal while spades-11 drops
  const hilt0 = arrange(['diamonds-10', 'clubs-7', 'clubs-9', 'spades-11'], 'warden', ['quicksilver-hilt']);
  const hilt = reduceGame(hilt0, {
    type: 'EQUIP_WEAPON',
    cardId: 'diamonds-10',
    expectedRevision: hilt0.revision,
  }).state;
  const hiltPrev = computeCardPreview(hilt, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-7',
    method: 'armed',
    expectedRevision: hilt.revision,
  });
  expect(hiltPrev.capDropLostCardIds).toEqual(['spades-11']);

  // 8. Vampiric net-zero/positive HP combat reports cleanKill: false
  const vamp0 = arrange(['clubs-4', 'spades-3', 'hearts-2'], 'warden');
  vamp0.cards['clubs-4'] = { ...vamp0.cards['clubs-4'], enchantment: 'vampiric' };
  vamp0.player.weapon = null;
  vamp0.player.hp = 10;
  vamp0.player.guard = 0;
  const vampPrev = computeCardPreview(vamp0, {
    type: 'RESOLVE_MONSTER',
    cardId: 'clubs-4',
    method: 'barehanded',
    expectedRevision: vamp0.revision,
  });
  expect(vampPrev.hpDelta).toBe(-1);
  expect(vampPrev.cleanKill).toBe(false);

  const vampNet0 = draft(vamp0);
  vampNet0.cards['spades-3'] = { ...vampNet0.cards['spades-3'], enchantment: 'vampiric' };
  const vampNet0Prev = computeCardPreview(vampNet0, {
    type: 'RESOLVE_MONSTER',
    cardId: 'spades-3',
    method: 'barehanded',
    expectedRevision: vampNet0.revision,
  });
  expect(vampNet0Prev.hpDelta).toBe(0);
  expect(vampNet0Prev.cleanKill).toBe(false);
});
