import { SHRINES } from '../../content';
import { maxGuardFor, type Tx } from '../internal';
import { hashSeed } from '../random/hashSeed';
import { nextRandom } from '../random/mulberry32';
import type { ConsumableId, RuleViolation, RunState, ShrineOptionId } from '../types';
import { reveal } from './rooms';

const FOUNTAIN_ITEMS: readonly ConsumableId[] = ['healing-salve', 'stone-skin'];
const OBELISK_ITEMS: readonly ConsumableId[] = ['oracles-eye', 'transposition', 'reforge-scroll'];
export const SHRINE_POOLS: Record<import('../types').ShrineId, readonly ConsumableId[]> = {
  'blood-altar': ['stone-skin'],
  'wayfarer-anvil': ['stone-skin'],
  'mender-fountain': FOUNTAIN_ITEMS,
  'whispering-obelisk': OBELISK_ITEMS,
};

export function openShrine(tx: Tx) {
  const s = tx.s;
  const seed = hashSeed(s.seed + '|shrine|' + s.floor);
  const pick = nextRandom(seed);
  const shrine = SHRINES[Math.floor(pick.value * SHRINES.length)];
  const pool = SHRINE_POOLS[shrine.id];
  const itemRoll = nextRandom(pick.state);
  const rewardConsumableId = pool[Math.floor(itemRoll.value * pool.length)];
  s.phase = 'shrine';
  s.floorCounters.shrineVisited = true;
  s.shrine = { shrineId: shrine.id, floor: s.floor, rewardConsumableId };
  tx.emit({ type: 'SHRINE_OPENED', shrineId: shrine.id, floor: s.floor });
}

export function validateShrineOption(s: RunState, option: ShrineOptionId): RuleViolation | null {
  if (!s.shrine) return 'INVALID_PHASE';
  if (option === 'leave') return null;
  if (option !== 'offer-a' && option !== 'offer-b') return 'TARGET_NOT_ELIGIBLE';
  const p = s.player;
  const hasEmptyBelt = s.belt.some((x) => x === null);
  switch (s.shrine.shrineId) {
    case 'blood-altar':
      if (option === 'offer-a') return p.hp > 4 ? null : 'TARGET_NOT_ELIGIBLE';
      if (!p.weapon) return 'NO_WEAPON_EQUIPPED';
      if (p.weapon.cap === null) return 'CONSUMABLE_NOT_USEFUL';
      return p.hp > 3 ? null : 'TARGET_NOT_ELIGIBLE';
    case 'wayfarer-anvil':
      if (option === 'offer-a') {
        if (p.gold < 3) return 'INSUFFICIENT_GOLD';
        if (!p.weapon) return 'NO_WEAPON_EQUIPPED';
        return p.weapon.cap !== null ? null : 'CONSUMABLE_NOT_USEFUL';
      }
      if (p.gold < 4) return 'INSUFFICIENT_GOLD';
      return p.guard < maxGuardFor(s) ? null : 'CONSUMABLE_NOT_USEFUL';
    case 'mender-fountain':
      if (option === 'offer-a') {
        if (p.gold < 4) return 'INSUFFICIENT_GOLD';
        return s.challengeId !== 'dry-well' && p.hp < p.maxHp ? null : 'CONSUMABLE_NOT_USEFUL';
      }
      if (p.gold < 3) return 'INSUFFICIENT_GOLD';
      return hasEmptyBelt ? null : 'BELT_FULL';
    case 'whispering-obelisk':
      if (option === 'offer-a') {
        if (p.hp <= 3) return 'TARGET_NOT_ELIGIBLE';
        return hasEmptyBelt ? null : 'BELT_FULL';
      }
      return p.gold >= 5 ? null : 'INSUFFICIENT_GOLD';
  }
}

export function applyShrineOption(tx: Tx, option: ShrineOptionId) {
  const s = tx.s;
  const p = s.player;
  const shrine = s.shrine!;
  const loseHp = (amount: number, source: string) => {
    const before = p.hp;
    p.hp = Math.max(1, before - amount);
    s.floorCounters.hpLostOnFloor += before - p.hp;
    tx.step(source, 'hp', before, p.hp);
  };
  const resetCap = (source: string) => {
    const w = p.weapon!;
    tx.emit({ type: 'WEAPON_CAP_CHANGED', cardId: w.cardId, before: w.cap, after: null, preserved: false });
    w.cap = null;
    tx.step(source, 'cap', 0, 1);
  };
  const giveConsumable = (defId: ConsumableId) => {
    const slot = s.belt[0] === null ? 0 : 1;
    s.belt[slot] = { id: 'item-' + s.nextInstanceId++, definitionId: defId };
  };

  if (option !== 'leave') {
    switch (shrine.shrineId) {
      case 'blood-altar':
        if (option === 'offer-a') {
          loseHp(4, 'blood-altar');
          tx.gold(6, 'blood-altar');
        } else {
          loseHp(3, 'blood-altar');
          resetCap('blood-altar');
        }
        break;
      case 'wayfarer-anvil':
        if (option === 'offer-a') {
          tx.gold(-3, 'wayfarer-anvil');
          resetCap('wayfarer-anvil');
        } else {
          tx.gold(-4, 'wayfarer-anvil');
          tx.guard(4, 'wayfarer-anvil');
        }
        break;
      case 'mender-fountain':
        if (option === 'offer-a') {
          tx.gold(-4, 'mender-fountain');
          tx.heal(5, 'mender-fountain');
        } else {
          tx.gold(-3, 'mender-fountain');
          giveConsumable(shrine.rewardConsumableId);
        }
        break;
      case 'whispering-obelisk':
        if (option === 'offer-a') {
          loseHp(3, 'whispering-obelisk');
          giveConsumable(shrine.rewardConsumableId);
        } else {
          tx.gold(-5, 'whispering-obelisk');
          tx.guard(2, 'whispering-obelisk');
          if (s.room) {
            s.room.oraclesEyeActive = true;
            reveal(tx, 'oracles-eye');
          }
        }
        break;
    }
  }
  s.shrine = null;
  s.phase = 'playing';
  tx.emit({ type: 'SHRINE_RESOLVED', shrineId: shrine.shrineId, option });
}
