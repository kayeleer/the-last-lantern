import {
  BOSSES,
  BOSS_POOLS,
  CARD_BY_ID,
  CLASS_BY_ID,
  ELITES,
  floorDefinition,
  stakeAtLeast,
  TUTORIAL_DECK,
} from '../../content';
import { has, Tx } from '../internal';
import { hashSeed } from '../random/hashSeed';
import { nextRandom } from '../random/mulberry32';
import { shuffle } from '../random/shuffle';
import {
  isDescentMode,
  type BossId,
  type CardInstance,
  type ChallengeId,
  type EnchantmentId,
  type FloorCounters,
  type RunState,
  type StakeId,
} from '../types';
import { freshWeapon } from './combat';
import { dealRoom } from './rooms';
import { floorClearScore } from './scoring';

export const roomCount = (n: number) => (n <= 0 ? 0 : Math.max(1, Math.ceil((n - 1) / 3)));
export const terminalRoomSize = (n: number) => (n < 2 ? Math.max(n, 0) : 2 + ((n - 2) % 3));
export function buildFloorDeck(
  floor: number,
  enchantments: Readonly<Record<string, EnchantmentId>> = {},
  banished: readonly string[] = [],
) {
  return floorDefinition(floor).cards
    .filter((c) => !banished.includes(c.identity))
    .map((c) => ({ ...c, enchantment: enchantments[c.identity] ?? null }));
}
export function generateBossSchedule(
  seed: number | string,
  challengeId?: ChallengeId | null,
  stake?: StakeId,
) {
  let stream = typeof seed === 'number' ? seed : hashSeed(seed + '|bosses');
  const schedule: (BossId | null)[] = [null, null, null, null, null];
  const slots: readonly (readonly [number, number])[] =
    challengeId === 'cursed-vault'
      ? [
          [1, 2],
          [2, 2],
          [3, 4],
          [4, 4],
          [5, 5],
        ]
      : stake && stakeAtLeast(stake, 'cursed-crypt')
        ? [
            [2, 2],
            [3, 4],
            [4, 4],
            [5, 5],
          ]
        : [
            [2, 2],
            [4, 4],
            [5, 5],
          ];
  for (const [floor, poolFloor] of slots) {
    const pool = BOSS_POOLS[poolFloor].filter((id) => !schedule.includes(id)),
      r = nextRandom(stream);
    schedule[floor - 1] = pool[Math.floor(r.value * pool.length)];
    stream = r.state;
  }
  return schedule;
}
export function endlessBossForFloor(seed: string, floor: number, prevBoss: BossId | null): BossId {
  const pool = BOSSES.map((b) => b.id).filter((id) => id !== prevBoss);
  const r = nextRandom(hashSeed(seed + '|bosses|endless|' + floor));
  return pool[Math.floor(r.value * pool.length)];
}
export function floorCounters(): FloorCounters {
  return {
    avoidedAnyRoom: false,
    cutpurseAvoidBonusUsed: false,
    skeletonKeyUsed: false,
    crookedCompassUsed: false,
    smokeBombAvoidUsedThisFloor: false,
    redLedgerUsed: 0,
    copperFlaskUsed: 0,
    smokeCloakUsed: 0,
    markedCoinUsed: 0,
    secondDraughtUsed: false,
    barehandedKills: 0,
    leechSaintUsed: 0,
    twinExecutionersUsed: 0,
    tollCollectorUsed: 0,
    armedAttacksOnFloor: 0,
    hpLostOnFloor: 0,
    pendingEchoHeal: 0,
    phoenixAshArmed: false,
    sharpenPending: false,
    forcedCommitAfterDoubleAvoid: false,
    loadedDieUsed: false,
    alchemistSetGoldUsed: false,
    shadowSetGuardUsed: false,
    gamblerSetGoldUsed: 0,
    shrineVisited: false,
  };
}
export const dungeonSeed = (s: RunState, floor: number) => hashSeed(s.seed + '|dungeon|' + floor);
export function prepareFloor(s: RunState, floor: number) {
  const list = s.isTutorial
    ? TUTORIAL_DECK.map((id) => ({ ...CARD_BY_ID[id] }))
    : isDescentMode(s.mode)
      ? buildFloorDeck(floor, s.persistentEnchantments, s.banishedIdentities)
      : buildFloorDeck(5);
  if (!s.isTutorial && isDescentMode(s.mode) && floor >= 3) {
    const candidates = list.filter((c) => c.kind === 'monster' && c.rank >= 7);
    const count = Math.min(floor === 3 ? 1 : 2, candidates.length);
    const eliteSeed = hashSeed(s.seed + '|elites|' + floor);
    const pickedMonsters = shuffle(candidates, eliteSeed);
    const pickedAffixes = shuffle(ELITES.map((e) => e.id), pickedMonsters.state);
    for (let i = 0; i < count; i++) {
      const target = pickedMonsters.cards[i];
      const idx = list.findIndex((c) => c.id === target.id);
      if (idx >= 0) list[idx] = { ...list[idx], elite: pickedAffixes.cards[i % pickedAffixes.cards.length] };
    }
  }
  const ids = list.map((c) => c.id),
    order = shuffle(ids, dungeonSeed(s, floor));
  return {
    cards: Object.fromEntries(list.map((c) => [c.id, c])),
    ids: s.isTutorial ? ids : order.cards,
    state: order.state,
  };
}
export function startFloor(tx: Tx, floor: number) {
  const s = tx.s,
    p = s.player,
    prep = s.shop?.campfireChosen,
    deck = prepareFloor(s, floor);
  s.floor = floor;
  s.phase = 'playing';
  s.room = null;
  s.activeBossId = s.bossSchedule[floor - 1];
  s.drawPile = s.pendingNextFloorDeck ? [...s.pendingNextFloorDeck] : deck.ids;
  s.cards = deck.cards;
  s.discardPile = [];
  s.pendingNextFloorDeck = null;
  s.rng.dungeon = deck.state;
  s.shop = null;
  s.scout = null;
  s.shrine = null;
  s.floorCounters = floorCounters();
  s.streak.count = 0;
  s.streak.tier = 'none';
  p.weapon = null;
  p.guard = 0;
  p.maxHp = s.challengeId === 'glass-lantern' ? 12 : 20;
  p.hp = p.maxHp;
  tx.emit({ type: 'FLOOR_STARTED', floor, bossId: s.activeBossId, deckSize: s.drawPile.length });
  if (p.classId) {
    const cls = CLASS_BY_ID[p.classId];
    const baseEntryHp = s.challengeId === 'glass-lantern' ? 12 : cls.entryHp;
    p.hp = Math.min(p.maxHp, baseEntryHp - (stakeAtLeast(s.stake, 'blood-moon') ? 2 : 0));
    if (cls.weaponPower) {
      const id = 'starter-' + cls.id;
      const c: CardInstance = {
        id,
        identity: id,
        suit: 'diamonds',
        rank: cls.weaponPower,
        kind: 'weapon',
        isClassStarter: true,
        enchantment: cls.id === 'hexblade' ? 'serrate' : null,
        carriedFromPrevRoom: false,
        elite: null,
      };
      s.cards[id] = c;
      p.weapon = freshWeapon(c);
    }
    if (p.keepsakeId === 'iron-buckle') tx.guard(2, 'iron-buckle');
    if (has(s, 'crooked-compass') && s.activeBossId === 'gaoler') tx.guard(3, 'crooked-compass');
    if (has(s, 'usurers-purse') && p.gold >= 12) tx.guard(2, 'usurers-purse');
    if (prep === 'fortify') tx.guard(4, 'fortify');
    s.floorCounters.sharpenPending = prep === 'sharpen';
  }
  dealRoom(tx);
}
export function finishFloor(tx: Tx) {
  const s = tx.s,
    p = s.player,
    bossId = s.activeBossId;
  s.floorCounters.pendingEchoHeal = 0;
  s.floorCounters.phoenixAshArmed = false;
  let interestGold = 0,
    floorScore = 0;
  if (isDescentMode(s.mode)) {
    if (p.hp >= 10) tx.gold(p.hp === p.maxHp ? 4 : 2, 'health-bonus');
    if (bossId) {
      tx.gold(3, 'boss-bounty');
      if (!s.stats.bossesDefeated.includes(bossId)) s.stats.bossesDefeated.push(bossId);
    }
    const purse = has(s, 'usurers-purse');
    interestGold = Math.min(purse ? 5 : 3, Math.floor(p.gold / (purse ? 4 : 5)));
    if (interestGold) tx.gold(interestGold, purse ? 'usurers-purse' : 'interest');
    tx.score(floorClearScore(s), 'floor-clear');
    floorScore = s.stats.totalScore - s.stats.floorScores.reduce((a, b) => a + b, 0);
    s.stats.floorScores.push(floorScore);
  }
  tx.emit({ type: 'FLOOR_CLEARED', floor: s.floor, bossId, interestGold, floorScore });
  s.room = null;
}
