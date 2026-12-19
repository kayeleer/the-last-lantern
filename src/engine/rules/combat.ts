import { CONSUMABLES, floorDefinition, stakeAtLeast } from '../../content';
import { has, hasSet, Tx, type Mutable } from '../internal';
import { nextRandom } from '../random/mulberry32';
import {
  isDescentMode,
  MAX_WEAPON_POWER,
  type CardInstance,
  type CombatMethod,
  type EquippedWeaponState,
  type RunState,
} from '../types';
import { lanternStreak } from './scoring';

export const endlessDepth = (s: RunState): number => (s.isEndless ? Math.max(0, s.floor - 5) : 0);
export const endlessDamageBonus = (s: RunState): number => {
  const d = endlessDepth(s);
  return d ? Math.min(6, Math.floor((d + 1) / 2)) : 0;
};

export function freshWeapon(c: CardInstance): Mutable<EquippedWeaponState> {
  return {
    cardId: c.id,
    basePower: c.rank,
    isClassStarter: c.isClassStarter,
    enchantment: c.enchantment,
    cap: null,
    slainMonsters: [],
    lifetimeKills: 0,
    consecutiveArmedKills: 0,
    armedStreakGoldAwarded: false,
    tongsUsed: false,
    unbrokenEdgeUsed: false,
    serrateUsed: false,
    sharpened: false,
  };
}
export function effectiveWeaponPower(s: RunState, w = s.player.weapon, tx?: Tx) {
  if (!w) return 0;
  let power = w.basePower;
  function add(id: string, n: number) {
    if (!n) return;
    const before = power;
    power = Math.min(MAX_WEAPON_POWER, power + n);
    tx?.step(id, 'power', before, power);
  }
  if (isDescentMode(s.mode) && !w.isClassStarter) {
    add('smithing', floorDefinition(s.floor).weaponBonus);
    if (w.enchantment === 'temper') add('temper', 2);
    if (has(s, 'whetstone')) add('whetstone', 1);
    if (hasSet(s, 'chain-smith', 2)) add('chain-smith-set-2', 1);
    if (w.sharpened) add('sharpen', 3);
  }
  if (s.challengeId === 'glass-lantern') add('glass-lantern', 3);
  return Math.min(MAX_WEAPON_POWER, power);
}
export const ordinaryLimit = (s: RunState) =>
  !s.player.weapon
    ? 0
    : s.player.weapon.cap === null
      ? 14
      : s.player.weapon.cap -
        Number(s.mode === 'classic-strict' || s.activeBossId === 'rust-king' || s.challengeId === 'iron-vow');
export function armedEligibility(s: RunState, rank: number) {
  const limit = ordinaryLimit(s);
  const usesHilt =
    !!s.player.weapon &&
    rank > limit &&
    rank <= limit + 2 &&
    has(s, 'quicksilver-hilt') &&
    !s.room?.quicksilverHiltUsed;
  return { legal: rank <= limit || usesHilt, usesHilt };
}
function discardWeapon(tx: Tx) {
  const p = tx.s.player;
  if (p.weapon) tx.s.discardPile.push(p.weapon.cardId, ...p.weapon.slainMonsters);
  p.weapon = null;
}
export function equipWeapon(tx: Tx, c: CardInstance) {
  const s = tx.s,
    old = s.player.weapon,
    w = freshWeapon(c);
  discardWeapon(tx);
  s.player.weapon = w;
  if (s.floorCounters.sharpenPending) {
    w.sharpened = true;
    s.floorCounters.sharpenPending = false;
  }
  if (c.enchantment === 'ward') tx.guard(3, 'ward');
  tx.emit({
    type: 'WEAPON_EQUIPPED',
    cardId: c.id,
    basePower: c.rank,
    effectivePower: effectiveWeaponPower(s, w, tx),
    replacedWeaponCardId: old?.cardId ?? null,
    discardedSlainCount: old?.slainMonsters.length ?? 0,
  });
}

function attach(tx: Tx, c: CardInstance, clean: boolean) {
  const s = tx.s,
    w = s.player.weapon!,
    r = s.room!,
    before = w.cap;
  w.slainMonsters.push(c.id);
  w.lifetimeKills++;
  w.consecutiveArmedKills++;
  s.floorCounters.armedAttacksOnFloor++;
  if (s.activeBossId === 'hollow-king' && c.rank <= 5 && !r.hollowKingBreakUsed) {
    r.hollowKingBreakUsed = true;
    discardWeapon(tx);
    tx.step('hollow-king', 'rule', 1, 0);
    tx.emit({ type: 'WEAPON_BROKEN', cardId: w.cardId, reason: 'hollow-king' });
    return;
  }
  const edge = has(s, 'the-unbroken-edge') && clean && !w.unbrokenEdgeUsed;
  const serrate = w.enchantment === 'serrate' && !w.serrateUsed;
  const tongs = has(s, 'forgemasters-tongs') && !w.isClassStarter && !w.tongsUsed;
  if (edge) {
    w.unbrokenEdgeUsed = true;
    tx.step('the-unbroken-edge', 'rule', 0, 1);
  }
  if (serrate) {
    w.serrateUsed = true;
    tx.step('serrate', 'rule', 0, 1);
  }
  if (tongs) {
    w.tongsUsed = true;
    tx.step('forgemasters-tongs', 'rule', 0, 1);
  }
  const preserved = edge || serrate;
  if (!preserved) w.cap = tongs ? Math.max(c.rank, 8) : c.rank;
  tx.emit({ type: 'WEAPON_CAP_CHANGED', cardId: w.cardId, before, after: w.cap, preserved });
}

function rewards(
  tx: Tx,
  c: CardInstance,
  method: CombatMethod,
  clean: boolean,
  used: Mutable<EquippedWeaponState> | null,
) {
  const s = tx.s,
    { stats, floorCounters: f, room, streak } = s,
    r = room!,
    armed = method === 'armed';
  stats.monstersDefeated++;
  if (armed) {
    stats.armedKills++;
    stats.maxWeaponKillChain = Math.max(stats.maxWeaponKillChain, used!.consecutiveArmedKills);
  } else {
    stats.barehandedKills++;
    f.barehandedKills++;
  }
  if (clean) {
    stats.cleanKills++;
    r.cleanKillsInRoom++;
  }
  tx.emit({
    type: 'MONSTER_DEFEATED',
    cardId: c.id,
    method,
    attachedToWeapon: armed && !!s.player.weapon,
    cleanKill: clean,
  });
  if (!isDescentMode(s.mode)) return;
  const third = !armed && f.barehandedKills % 3 === 0;
  if (c.enchantment === 'vampiric') tx.heal(3, 'vampiric');
  if (third && has(s, 'broken-tooth')) tx.heal(3, 'broken-tooth');
  if (third && s.player.keepsakeId === 'wrapped-knuckles') tx.guard(2, 'wrapped-knuckles');
  if (armed && used!.lifetimeKills % 3 === 0 && has(s, 'sword-knot')) tx.guard(2, 'sword-knot');
  if (armed && used!.lifetimeKills % 3 === 0 && hasSet(s, 'chain-smith', 3))
    tx.heal(2, 'chain-smith-set-3');
  if (!armed && c.rank >= 6 && hasSet(s, 'brawler', 2)) tx.guard(1, 'brawler-set-2');
  if (!armed && has(s, 'pit-fighters-belt') && !r.pitFightersBeltUsed) {
    r.pitFightersBeltUsed = true;
    tx.guard(c.rank >= 8 ? 2 : 1, 'pit-fighters-belt');
  }
  const goldBefore = s.player.gold;
  if (c.enchantment === 'gild') tx.gold(3, 'gild');
  if (!armed && has(s, 'red-ledger') && c.rank >= 6 && f.redLedgerUsed < 2) {
    f.redLedgerUsed++;
    tx.gold(2, 'red-ledger');
  }
  if (clean && has(s, 'golden-fang') && c.rank >= 8 && !r.goldenFangUsed) {
    r.goldenFangUsed = true;
    tx.gold(2, 'golden-fang');
  }
  if (c.carriedFromPrevRoom && has(s, 'marked-coin') && f.markedCoinUsed < 3) {
    f.markedCoinUsed++;
    tx.gold(2, 'marked-coin');
  }
  if (armed && used!.consecutiveArmedKills === 3 && !used!.armedStreakGoldAwarded) {
    used!.armedStreakGoldAwarded = true;
    tx.gold(1, 'armed-chain');
  }
  if (clean && r.cleanKillsInRoom === 2 && !r.cleanRoomBonusAwarded) {
    r.cleanRoomBonusAwarded = true;
    tx.gold(1, 'clean-pair');
  }
  if (clean && hasSet(s, 'gilded-gambler', 3) && f.gamblerSetGoldUsed < 3) {
    f.gamblerSetGoldUsed++;
    tx.gold(1, 'gilded-gambler-set-3');
  }
  if (!armed) stats.goldFromBarehanded += s.player.gold - goldBefore;
  const before = streak.count;
  streak.count = clean ? before + 1 : 0;
  streak.maxCountThisRun = Math.max(streak.maxCountThisRun, streak.count);
  const { tier, bonus } = lanternStreak(streak.count);
  streak.tier = tier;
  tx.score(c.rank * 10, 'monster');
  if (bonus) tx.score(bonus, 'lantern-streak');
  if (c.elite === 'armored') {
    tx.guard(3, 'armored');
    tx.score(100, 'armored');
    tx.emit({ type: 'ELITE_BOUNTY', cardId: c.id, affix: 'armored', droppedConsumable: null });
  } else if (c.elite === 'hoarder') {
    tx.gold(4, 'hoarder');
    tx.score(100, 'hoarder');
    tx.emit({ type: 'ELITE_BOUNTY', cardId: c.id, affix: 'hoarder', droppedConsumable: null });
  } else if (c.elite === 'frenzied') {
    tx.heal(3, 'frenzied');
    tx.score(150, 'frenzied');
    const emptySlot: 0 | 1 | null = s.belt[0] === null ? 0 : s.belt[1] === null ? 1 : null;
    let droppedConsumable: (typeof CONSUMABLES)[number]['id'] | null = null;
    if (emptySlot !== null) {
      const rolled = nextRandom(s.rng.rewards);
      s.rng.rewards = rolled.state;
      droppedConsumable = CONSUMABLES[Math.floor(rolled.value * CONSUMABLES.length)].id;
      s.belt[emptySlot] = { id: 'item-' + s.nextInstanceId++, definitionId: droppedConsumable };
    }
    tx.emit({ type: 'ELITE_BOUNTY', cardId: c.id, affix: 'frenzied', droppedConsumable });
  }
  if (streak.count !== before)
    tx.emit({ type: 'STREAK_CHANGED', before, after: streak.count, tier, bonusScore: bonus });
}

export function resolveCombat(tx: Tx, c: CardInstance, method: CombatMethod) {
  const s = tx.s,
    p = s.player,
    r = s.room!,
    f = s.floorCounters,
    w = p.weapon,
    armed = method === 'armed';
  const { hp: hpBefore, guard: guardBefore, gold } = p;
  const usesQuicksilverHilt = armed && armedEligibility(s, c.rank).usesHilt;
  tx.emit({ type: 'COMBAT_STARTED', cardId: c.id, method, monsterRank: c.rank, usesQuicksilverHilt });
  if (usesQuicksilverHilt) {
    r.quicksilverHiltUsed = true;
    tx.step('quicksilver-hilt', 'rule', 0, 1);
  }
  let damage: number = c.rank;
  tx.step('printed-rank', 'damage', 0, damage);
  function adjust(id: string, n: number) {
    const old = damage;
    damage = Math.max(0, damage + n);
    tx.step(id, 'damage', old, damage);
  }
  if (armed) adjust('weapon', -effectiveWeaponPower(s, w, tx));
  if (s.activeBossId === 'twin-executioners' && c.rank >= 10 && f.twinExecutionersUsed < 2) {
    f.twinExecutionersUsed++;
    adjust('twin-executioners', 3);
  }
  if (s.activeBossId === 'mourning-bell' && r.committedRoomNumber % 3 === 0 && !r.mourningBellResolved) {
    r.mourningBellResolved = true;
    adjust('mourning-bell', 4);
  }
  const depthBonus = endlessDamageBonus(s);
  if (depthBonus) adjust('endless-depth', depthBonus);
  if (isDescentMode(s.mode)) {
    if (stakeAtLeast(s.stake, 'dying-flame') && s.floor >= 4) adjust('dying-flame', 1);
    if (c.elite === 'armored' && armed) adjust('armored', 2);
    else if (c.elite === 'hoarder') adjust('hoarder', 1);
    else if (c.elite === 'frenzied') adjust('frenzied', 2);
    if (c.enchantment === 'weaken') adjust('weaken', -4);
    if (r.crimsonCovenantArmed) {
      adjust('crimson-covenant', -4);
      r.crimsonCovenantArmed = false;
    }
    if (!armed) {
      if (p.classId === 'pugilist') adjust('pugilist', -1);
      if (has(s, 'brass-knuckles')) adjust('brass-knuckles', -1);
      if (hasSet(s, 'brawler', 3)) adjust('brawler-set-3', -1);
      if (has(s, 'heart-of-the-ox') && hpBefore <= 8) adjust('heart-of-the-ox', -3);
    }
    if (damage > 0 && gold >= 15 && has(s, 'crown-of-avarice') && !r.crownOfAvariceUsed) {
      adjust('crown-of-avarice', -2);
      r.crownOfAvariceUsed = true;
    }
  }
  const guardAbsorbed = Math.min(guardBefore, damage),
    rawDamage = damage;
  if (guardAbsorbed) {
    tx.guard(-guardAbsorbed, 'absorb');
    adjust('guard', -guardAbsorbed);
  }
  p.hp = Math.max(0, hpBefore - damage);
  const hpLost = hpBefore - p.hp;
  tx.step('combat', 'hp', hpBefore, p.hp);
  const saved = isDescentMode(s.mode) && !p.hp && f.phoenixAshArmed;
  tx.emit({
    type: 'DAMAGE_APPLIED',
    rawDamage,
    guardAbsorbed,
    hpLost,
    hpBefore,
    hpAfter: p.hp,
    guardBefore,
    guardAfter: p.guard,
    heavy: damage >= 6,
  });
  if (saved) {
    p.hp = 1;
    f.phoenixAshArmed = false;
    tx.step('phoenix-ash', 'hp', 0, 1);
    tx.emit({ type: 'PHOENIX_ASH_TRIGGERED', hpBefore: 0, hpAfter: 1 });
  }
  f.hpLostOnFloor += hpLost;
  const clean = !saved && p.hp === hpBefore;
  if (armed) attach(tx, c, clean);
  else {
    if (w) w.consecutiveArmedKills = 0;
    s.discardPile.push(c.id);
  }
  if (p.hp > 0) rewards(tx, c, method, clean, w);
  else {
    s.streak.count = 0;
    s.streak.tier = 'none';
  }
}
