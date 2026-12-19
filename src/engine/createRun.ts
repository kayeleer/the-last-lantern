import { CLASS_BY_ID, stakeAtLeast } from '../content';
import {
  CONTENT_VERSION,
  isDescentMode,
  RULES_VERSION,
  SCHEMA_VERSION,
  type RunConfig,
  type RunState,
} from './types';
import { Tx, type Draft } from './internal';
import { dailyDescentClass } from './random/dailySeed';
import { hashSeed, normalizeSeed } from './random/hashSeed';
import { floorCounters, generateBossSchedule, startFloor } from './rules/floors';

export function createRun(config: RunConfig): RunState {
  const mode = config.tutorial ? 'classic' : config.mode,
    descent = isDescentMode(mode),
    seed = normalizeSeed(config.seed);
  const challengeId = mode === 'challenge' ? (config.challengeId ?? 'dry-well') : null;
  const classId = descent
      ? mode === 'daily-descent'
        ? dailyDescentClass(seed)
        : (config.classId ?? 'warden')
      : null,
    stake = descent && mode !== 'daily-descent' ? (config.stake ?? 'torchlight') : 'torchlight',
    baseGold = descent ? (stakeAtLeast(stake, 'hollow-purse') ? 0 : 3) : 0,
    gold = baseGold + (classId === 'gambler' ? 5 : 0);
  const rng = {
    bosses: hashSeed(seed + '|bosses'),
    shop: hashSeed(seed + '|shop'),
    dungeon: hashSeed(seed + '|dungeon'),
    rewards: hashSeed(seed + '|rewards'),
  };
  const state: Draft = {
    schemaVersion: SCHEMA_VERSION,
    contentVersion: CONTENT_VERSION,
    rulesVersion: RULES_VERSION,
    revision: 0,
    actionCount: 0,
    nextInstanceId: 1,
    seed,
    mode,
    challengeId,
    isEndless: false,
    stake,
    isTutorial: !!config.tutorial,
    tutorialStep: 0,
    phase: 'playing',
    floor: 1,
    totalFloors: descent ? 5 : 1,
    player: {
      hp: challengeId === 'glass-lantern' ? 12 : 20,
      maxHp: challengeId === 'glass-lantern' ? 12 : 20,
      guard: 0,
      gold,
      classId,
      keepsakeId: classId ? CLASS_BY_ID[classId].keepsakeId : null,
      weapon: null,
    },
    cards: {},
    drawPile: [],
    discardPile: [],
    room: null,
    floorCounters: floorCounters(),
    relics: [],
    belt: [null, null],
    bossSchedule: descent ? generateBossSchedule(rng.bosses, challengeId, stake) : [null],
    activeBossId: null,
    persistentEnchantments: {},
    banishedIdentities: [],
    banishCount: 0,
    shop: null,
    scout: null,
    shrine: null,
    streak: { count: 0, tier: 'none', maxCountThisRun: 0 },
    rng,
    history: [],
    defeatRecap: null,
    score: 0,
    outcome: null,
    pendingNextFloorDeck: null,
    stats: {
      monstersDefeated: 0,
      barehandedKills: 0,
      armedKills: 0,
      cleanKills: 0,
      roomsCleared: 0,
      roomsAvoided: 0,
      actualHpRestored: 0,
      overhealGuardGained: 0,
      goldEarned: 0,
      goldFromBarehanded: 0,
      goldSpent: 0,
      cardsExchanged: 0,
      peakGoldHeld: gold,
      maxWeaponKillChain: 0,
      bossesDefeated: [],
      relicsDiscovered: [],
      floorScores: [],
      totalScore: 0,
      lastResolvedCardKind: null,
      lastResolvedCardRank: null,
    },
  };
  startFloor(new Tx(state), 1);
  return state;
}
