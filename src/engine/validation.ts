import {
  BOSS_BY_ID,
  BOSS_POOLS,
  CARD_BY_ID,
  CHALLENGE_BY_ID,
  CLASS_BY_ID,
  CONSUMABLE_BY_ID,
  ELITE_BY_ID,
  floorDefinition,
  maxGuardForStake,
  RELIC_BY_ID,
  SERVICE_BY_ID,
  SHRINE_BY_ID,
  STAKE_BY_ID,
  stakeAtLeast,
  TUTORIAL_DECK,
} from '../content';
import {
  CONTENT_VERSION,
  isDescentMode,
  RULES_VERSION,
  SCHEMA_VERSION,
  type RunState,
} from './types';
import { dailyDescentClass } from './random/dailySeed';
import { floorCounters } from './rules/floors';
import { classicScore, descentScore } from './rules/scoring';
import { SHRINE_POOLS } from './rules/shrines';

function finiteTree(node: unknown): boolean {
  if (typeof node === 'number') return Number.isFinite(node);
  if (!node || typeof node !== 'object') return true;
  for (const key in node) if (!finiteTree((node as Record<string, unknown>)[key])) return false;
  return true;
}
export function validateRunState(s: RunState): string[] {
  const errors: string[] = [];
  const check = (condition: unknown, description: string) => {
    if (!condition) errors.push(description);
  };
  try {
    check(
      s.schemaVersion === SCHEMA_VERSION &&
        s.contentVersion === CONTENT_VERSION &&
        s.rulesVersion === RULES_VERSION,
      'versions',
    );
    check(
      typeof s.seed === 'string' &&
        s.seed.length &&
        ['classic', 'classic-strict', 'daily-classic', 'descent', 'daily-descent', 'challenge'].includes(
          s.mode,
        ),
      'configuration',
    );
    const d = isDescentMode(s.mode),
      p = s.player,
      r = s.room,
      w = p.weapon;
    check(
      typeof s.isEndless === 'boolean' &&
        (!s.isEndless || (s.mode === 'descent' && s.floor >= 5)) &&
        (s.mode === 'challenge'
          ? !!s.challengeId && Object.hasOwn(CHALLENGE_BY_ID, s.challengeId)
          : s.challengeId === null),
      'challenge/endless',
    );
    check(
      s.totalFloors === (d ? 5 : 1) &&
        Number.isInteger(s.floor) &&
        (s.isEndless ? s.floor >= 5 : s.floor >= 1 && s.floor <= s.totalFloors),
      'floor',
    );
    const vault = s.challengeId === 'cursed-vault';
    const cursedCrypt = d && stakeAtLeast(s.stake, 'cursed-crypt');
    const baseBossOk =
      s.bossSchedule.length >= s.totalFloors &&
      (s.isEndless ? s.bossSchedule.length >= s.floor + Number(!!s.shop) : s.bossSchedule.length === s.totalFloors) &&
      s.bossSchedule.slice(0, s.totalFloors).every((b, i) => {
        if (!d) return b === null;
        if (vault) {
          const poolIdx = i < 2 ? 2 : i < 4 ? 4 : 5;
          return !!b && BOSS_POOLS[poolIdx].includes(b);
        }
        if (cursedCrypt && i === 2) return !!b && BOSS_POOLS[4].includes(b);
        return BOSS_POOLS[i + 1] ? !!b && BOSS_POOLS[i + 1].includes(b) : b === null;
      }) &&
      s.bossSchedule.slice(s.totalFloors).every((b, i) => {
        const idx = s.totalFloors + i;
        return !!b && Object.hasOwn(BOSS_BY_ID, b) && b !== s.bossSchedule[idx - 1];
      }) &&
      (s.bossSchedule[s.floor - 1] ?? null) === s.activeBossId;
    check(
      Object.hasOwn(STAKE_BY_ID, s.stake) &&
        (s.mode !== 'daily-descent' || s.stake === 'torchlight') &&
        baseBossOk,
      'boss schedule',
    );
    check(
      new Set(s.bossSchedule.slice(0, s.totalFloors).filter(Boolean)).size ===
        (d ? (vault ? 5 : cursedCrypt ? 4 : 3) : 0),
      'duplicate bosses',
    );
    check(
      Number.isInteger(s.nextInstanceId) &&
        s.nextInstanceId >= 1 &&
        Number.isInteger(s.score) &&
        typeof s.isTutorial === 'boolean' &&
        (!s.isTutorial || s.mode === 'classic'),
      'run metadata',
    );
    check(
      Array.isArray(s.history) &&
        s.history.every(
          (h, i) => h.revision === i + 1 && typeof h.summary === 'string' && Number.isInteger(h.floor),
        ),
      'history',
    );
    check(
      Number.isInteger(s.revision) &&
        s.revision === s.actionCount &&
        s.revision >= 0 &&
        s.history.length === s.revision,
      'revision',
    );
    const expectedMaxHp = s.challengeId === 'glass-lantern' ? 12 : 20;
    check(
      p.maxHp === expectedMaxHp &&
        Number.isInteger(p.hp) &&
        p.hp >= 0 &&
        p.hp <= p.maxHp &&
        Number.isInteger(p.guard) &&
        p.guard >= 0 &&
        p.guard <= maxGuardForStake(s.stake) &&
        Number.isInteger(p.gold) &&
        p.gold >= 0,
      'resources',
    );
    check(
      d
        ? p.classId &&
          CLASS_BY_ID[p.classId]?.keepsakeId === p.keepsakeId &&
          (s.mode !== 'daily-descent' || p.classId === dailyDescentClass(s.seed))
        : p.classId === null &&
            p.keepsakeId === null &&
            !p.gold &&
            !p.guard &&
            !s.relics.length &&
            s.belt.every((x) => x === null) &&
            !s.banishedIdentities.length &&
            !Object.keys(s.persistentEnchantments).length &&
            s.stake === 'torchlight' &&
            s.streak.count === 0 &&
            s.streak.tier === 'none' &&
            s.streak.maxCountThisRun === 0 &&
            !s.floorCounters.pendingEchoHeal &&
            !s.floorCounters.phoenixAshArmed &&
            !s.floorCounters.sharpenPending &&
            !s.floorCounters.cutpurseAvoidBonusUsed &&
            !s.floorCounters.skeletonKeyUsed &&
            !s.floorCounters.crookedCompassUsed &&
            !s.floorCounters.smokeBombAvoidUsedThisFloor &&
            !s.floorCounters.redLedgerUsed &&
            !s.floorCounters.copperFlaskUsed &&
            !s.floorCounters.smokeCloakUsed &&
            !s.floorCounters.markedCoinUsed &&
            !s.floorCounters.secondDraughtUsed &&
            !s.floorCounters.leechSaintUsed &&
            !s.floorCounters.twinExecutionersUsed &&
            !s.floorCounters.tollCollectorUsed &&
            !s.floorCounters.forcedCommitAfterDoubleAvoid &&
            !s.floorCounters.loadedDieUsed &&
            !s.floorCounters.alchemistSetGoldUsed &&
            !s.floorCounters.shadowSetGuardUsed &&
            !s.floorCounters.gamblerSetGoldUsed &&
            !s.floorCounters.shrineVisited &&
            s.shrine === null,
      'class',
    );
    check(
      ['playing', 'shrine', 'shop', 'scout', 'victory', 'defeat'].includes(s.phase) &&
        !p.hp === (s.phase === 'defeat') &&
        s.outcome === (s.phase === 'victory' || s.phase === 'defeat' ? s.phase : null),
      'phase',
    );
    check(
      !!r === (s.phase === 'playing' || s.phase === 'shrine' || s.phase === 'defeat') &&
        !!s.shrine === (s.phase === 'shrine') &&
        !!s.shop === (s.phase === 'shop' || s.phase === 'scout') &&
        !!s.scout === (s.phase === 'scout'),
      'phase payload',
    );
    if (s.shrine) {
      check(
        d &&
          Object.hasOwn(SHRINE_BY_ID, s.shrine.shrineId) &&
          s.shrine.floor === s.floor &&
          s.floorCounters.shrineVisited &&
          !!r &&
          r.committedRoomNumber === 3 &&
          !r.committed &&
          !r.isTerminalRoom &&
          SHRINE_POOLS[s.shrine.shrineId].includes(s.shrine.rewardConsumableId),
        'shrine',
      );
    }
    if (s.phase === 'victory') {
      check(
        !s.isEndless &&
          s.floor === s.totalFloors &&
          s.drawPile.length === 0 &&
          r === null &&
          p.hp > 0 &&
          s.stats.roomsCleared >= 1,
        'victory completion',
      );
    }
    if (s.phase === 'shop' || s.phase === 'scout') {
      check(
        d && s.drawPile.length === 0 && r === null && p.hp > 0 && (s.isEndless || s.floor < s.totalFloors),
        'shop boundary',
      );
    }
    if (s.outcome) {
      const expectedScore = d ? descentScore(s) : classicScore(s);
      check(s.score === expectedScore, 'terminal score');
    }
    if (!s.shop) check(s.pendingNextFloorDeck === null, 'unexpected prepared deck');
    if (r) {
      if (!d) {
        check(
          !r.oraclesEyeActive &&
            !r.crimsonCovenantArmed &&
            !r.crimsonCovenantUsed &&
            !r.quicksilverHiltUsed &&
            !r.crownOfAvariceUsed &&
            !r.pitFightersBeltUsed &&
            !r.goldenFangUsed &&
            !r.masterKeyUsed &&
            !r.hollowKingBreakUsed &&
            !r.mourningBellResolved &&
            r.concealedCardId === null &&
            r.consecutiveAvoids <= 1,
          'classic room isolation',
        );
      }
      check(
        Number.isInteger(r.committedRoomNumber) &&
          r.committedRoomNumber >= 0 &&
          Number.isInteger(r.resolvedInRoom) &&
          r.resolvedInRoom >= 0 &&
          r.requiredResolutions <= 4 &&
          r.resolvedInRoom <= r.requiredResolutions &&
          typeof r.potionUsedInRoom === 'boolean' &&
          (r.isTerminalRoom || r.requiredResolutions === 3),
        'room counters',
      );
      check(
        r.cardIds.length <= 4 &&
          (s.outcome || r.cardIds.length > 0) &&
          r.isTerminalRoom === !s.drawPile.length &&
          r.requiredResolutions === r.cardIds.length + r.resolvedInRoom - (r.isTerminalRoom ? 0 : 1),
        'room size',
      );
      check(
        !r.concealedCardId || (!r.isTerminalRoom && !r.committed && r.cardIds.includes(r.concealedCardId)),
        'concealment',
      );
      check(r.consecutiveAvoids <= 2 && r.committed === r.resolvedInRoom > 0, 'commitment');
    }
    const ids = [
      ...s.drawPile,
      ...s.discardPile,
      ...(r?.cardIds ?? []),
      ...(w ? [w.cardId, ...w.slainMonsters] : []),
    ];
    // A purchase changes the next deck. The completed floor still owns its original cards.
    const removed = s.shop?.banishesBought
      ? s.banishedIdentities.slice(0, -s.shop.banishesBought)
      : s.banishedIdentities;
    const expected = s.isTutorial
      ? TUTORIAL_DECK
      : floorDefinition(d ? s.floor : 5)
          .cards.map((c) => c.id)
          .filter((id) => !removed.includes(id));
    const starter = p.classId && CLASS_BY_ID[p.classId].weaponPower ? 'starter-' + p.classId : null;
    check(
      new Set(ids).size === ids.length &&
        ids.length === Object.keys(s.cards).length &&
        ids.length === expected.length + Number(!!starter) &&
        expected.every((id) => Object.hasOwn(s.cards, id)) &&
        (!starter || s.cards[starter]?.isClassStarter),
      'card conservation',
    );
    check(
      ids.every((id) => {
        const c = s.cards[id],
          ref = CARD_BY_ID[id];
        return (
          (c.id === 'starter-hexblade'
            ? c.enchantment === 'serrate' && d
            : c.enchantment === null ||
              (Object.hasOwn(SERVICE_BY_ID, c.enchantment) &&
                String(c.enchantment) !== 'banish' &&
                SERVICE_BY_ID[c.enchantment].eligibleTargetKind === c.kind &&
                !c.isClassStarter &&
                d)) &&
          (c.elite === null ||
            (d && s.floor >= 3 && c.kind === 'monster' && Object.hasOwn(ELITE_BY_ID, c.elite))) &&
          c.id === id &&
          c.identity === id &&
          (id === starter
            ? c.kind === 'weapon' && c.rank === CLASS_BY_ID[p.classId!].weaponPower
            : !c.isClassStarter && ref?.rank === c.rank && ref.kind === c.kind && ref.suit === c.suit)
        );
      }),
      'card identity',
    );
    if (w)
      check(
        s.cards[w.cardId].kind === 'weapon' &&
          w.basePower === s.cards[w.cardId].rank &&
          w.isClassStarter === s.cards[w.cardId].isClassStarter &&
          w.enchantment === s.cards[w.cardId].enchantment &&
          w.slainMonsters.every((id) => s.cards[id].kind === 'monster') &&
          w.lifetimeKills === w.slainMonsters.length &&
          w.consecutiveArmedKills <= w.lifetimeKills &&
          (w.cap === null || (w.cap >= 2 && w.cap <= 14)),
        'weapon',
      );
    check(
      s.belt.length === 2 && s.belt.every((x) => !x || Object.hasOwn(CONSUMABLE_BY_ID, x.definitionId)),
      'belt',
    );
    check(
      s.relics.length <= 4 &&
        new Set(s.relics.map((x) => x.definitionId)).size === s.relics.length &&
        s.relics.every((x) => Object.hasOwn(RELIC_BY_ID, x.definitionId)),
      'relics',
    );
    check(
      s.banishCount === s.banishedIdentities.length &&
        s.banishCount <= 2 &&
        new Set(s.banishedIdentities).size === s.banishCount &&
        s.banishedIdentities.every((id) => CARD_BY_ID[id]?.kind === 'monster'),
      'banishment',
    );
    check(
      Object.entries(s.persistentEnchantments).every(
        ([id, e]) =>
          Object.hasOwn(CARD_BY_ID, id) &&
          Object.hasOwn(SERVICE_BY_ID, e) &&
          String(e) !== 'banish' &&
          CARD_BY_ID[id].kind === SERVICE_BY_ID[e].eligibleTargetKind,
      ),
      'enchantments',
    );
    check(
      Object.entries(floorCounters()).every(
        ([k, v]) => typeof s.floorCounters[k as keyof typeof s.floorCounters] === typeof v,
      ),
      'counters',
    );
    check(
      ['dungeon', 'bosses', 'shop', 'rewards'].every((k) =>
        Number.isInteger(s.rng[k as keyof typeof s.rng]),
      ) &&
        Number.isInteger(s.stats.roomsCleared) &&
        Array.isArray(s.stats.floorScores) &&
        Number.isInteger(s.streak.count),
      'stats',
    );
    const expectedFloorScores = d
      ? s.phase === 'victory'
        ? s.totalFloors
        : s.phase === 'shop' || s.phase === 'scout'
          ? s.floor
          : s.floor - 1
      : 0;
    check(Array.isArray(s.stats.bossesDefeated), 'bossesDefeated array');
    check(
      new Set(s.stats.bossesDefeated).size === s.stats.bossesDefeated.length &&
        s.stats.bossesDefeated.every((b) => d && Object.hasOwn(BOSS_BY_ID, b)),
      'bossesDefeated items',
    );
    check(
      Array.isArray(s.stats.relicsDiscovered) &&
        new Set(s.stats.relicsDiscovered).size === s.stats.relicsDiscovered.length &&
        s.stats.relicsDiscovered.every((id) => d && Object.hasOwn(RELIC_BY_ID, id)),
      'relicsDiscovered',
    );
    check(
      s.stats.floorScores.length === expectedFloorScores &&
        s.stats.floorScores.every((n) => Number.isInteger(n) && n >= 0),
      `floorScores (${s.stats.floorScores.length}!=${expectedFloorScores}, mode=${s.mode}, phase=${s.phase}, floor=${s.floor})`,
    );
    check(
      [
        'monstersDefeated',
        'barehandedKills',
        'armedKills',
        'cleanKills',
        'roomsAvoided',
        'actualHpRestored',
        'overhealGuardGained',
        'goldEarned',
        'goldFromBarehanded',
        'goldSpent',
        'cardsExchanged',
        'peakGoldHeld',
        'maxWeaponKillChain',
        'totalScore',
      ].every((key) => {
        const v = s.stats[key as keyof typeof s.stats];
        return Number.isInteger(v) && (key === 'totalScore' && !d ? true : (v as number) >= 0);
      }),
      'run stats',
    );
    if (s.shop) {
      check(
        s.shop.relicOffers.length === 3 &&
          s.shop.consumableOffers.length === 2 &&
          s.shop.serviceOffers.length === 10 &&
          Array.isArray(s.shop.soldRelicIdsThisVisit) &&
          s.shop.rerollCount >= 0 &&
          s.shop.rerollCount <= 3 &&
          s.shop.enchantmentsBought >= 0 &&
          s.shop.enchantmentsBought <= 2 &&
          [0, 1].includes(s.shop.banishesBought) &&
          s.shop.nextBossId === (s.bossSchedule[s.floor] ?? null),
        'merchant limits',
      );
      check(
        d &&
          s.shop.forNextFloor === s.floor + 1 &&
          (s.isEndless || s.floor < 5) &&
          s.shop.relicOffers.every((o) => RELIC_BY_ID[o.definitionId] && o.price >= 3) &&
          s.shop.consumableOffers.every((o) => CONSUMABLE_BY_ID[o.definitionId] && o.price > 0) &&
          s.shop.serviceOffers.every((o) => SERVICE_BY_ID[o.serviceId] && o.price > 0),
        'shop',
      );
      const order = s.scout?.fullDeckOrder ?? s.pendingNextFloorDeck;
      if (order) {
        const list = floorDefinition(s.shop.forNextFloor).cards.filter(
          (c) => !s.banishedIdentities.includes(c.id),
        );
        check(
          order.length === list.length &&
            new Set(order).size === list.length &&
            list.every((c) => order.includes(c.id)),
          'prepared deck',
        );
        if (s.scout)
          check(
            s.scout.cardIds.every((id, i) => order[i] === id && s.scout!.cards[id].id === id),
            'scout',
          );
      }
    }
    check(finiteTree(s), 'finite numbers');
  } catch {
    errors.push('invalid structure');
  }
  return errors;
}
export function assertRunInvariants(s: RunState) {
  const errors = validateRunState(s);
  if (errors.length)
    throw Error('Run invariant failed (' + errors.join(', ') + ') at ' + s.seed + ' #' + s.revision);
}
export const isValidRunState = (x: unknown): x is RunState => !validateRunState(x as RunState).length;
