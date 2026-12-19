import { CAMPFIRE_CHOICES, floorDefinition } from '../content';
import type { GameAction } from './actions';
import { rerollCost } from './economy/shop';
import { drawRevealCount, has, maxGuardFor } from './internal';
import { armedEligibility } from './rules/combat';
import { validateShrineOption } from './rules/shrines';
import { isDescentMode, type RuleViolation, type RunState } from './types';

function avoidReason(s: RunState, smoke = false): RuleViolation | null {
  const r = s.room!;
  if (s.challengeId === 'iron-vow') return 'AVOID_NOT_ALLOWED';
  if (r.committed) return 'AVOID_AFTER_COMMIT';
  if (r.isTerminalRoom || !s.drawPile.length) return 'AVOID_TERMINAL_ROOM';
  if (s.activeBossId === 'gaoler') return 'AVOID_BOSS_FORBIDDEN';
  if (smoke && !r.consecutiveAvoids) return 'CONSUMABLE_NOT_USEFUL';
  if (
    r.consecutiveAvoids >= 2 ||
    (r.consecutiveAvoids === 1 &&
      !smoke &&
      (!has(s, 'crooked-compass') || s.floorCounters.crookedCompassUsed))
  )
    return 'AVOID_CONSECUTIVE';
  return null;
}
function targetReason(s: RunState, id: string): RuleViolation | null {
  if (!s.room!.cardIds.includes(id)) return 'CARD_NOT_IN_ROOM';
  if (s.room!.concealedCardId === id) return 'CARD_CONCEALED';
  return null;
}
export function validateAction(s: RunState, a: GameAction): RuleViolation | null {
  if (a.expectedRevision !== s.revision) return 'STALE_REVISION';
  if (a.type === 'ENTER_ENDLESS') {
    return s.phase === 'victory' && s.mode === 'descent' && !s.isEndless && s.player.hp > 0
      ? null
      : 'INVALID_PHASE';
  }
  if (s.outcome) return 'ALREADY_TERMINAL';
  const { player: p, room: r, shop, scout } = s;
  if (s.phase === 'shrine' && s.shrine) {
    return a.type === 'CHOOSE_SHRINE' ? validateShrineOption(s, a.option) : 'INVALID_PHASE';
  }
  if (s.phase === 'scout' && scout) {
    if (a.type === 'SCOUT_CONFIRM') return null;
    if (a.type !== 'SCOUT_SWAP') return 'INVALID_PHASE';
    if (scout.swapUsed) return 'SCOUT_SWAP_USED';
    return a.indexA !== a.indexB &&
      [a.indexA, a.indexB].every((i) => Number.isInteger(i) && i >= 0 && i < scout.cardIds.length)
      ? null
      : 'TARGET_NOT_ELIGIBLE';
  }
  if (s.phase === 'shop' && shop) {
    switch (a.type) {
      case 'ADVANCE_FLOOR':
        return null;
      case 'CHOOSE_CAMPFIRE':
        return shop.campfireChosen
          ? 'CAMPFIRE_ALREADY_CHOSEN'
          : CAMPFIRE_CHOICES.some((c) => c.id === a.choice)
            ? null
            : 'TARGET_NOT_ELIGIBLE';
      case 'SHOP_BUY_RELIC': {
        const o = shop.relicOffers.find((x) => x.id === a.offerId);
        if (!o) return 'OFFER_NOT_FOUND';
        if (o.sold) return 'OFFER_SOLD';
        if (has(s, o.definitionId)) return 'DUPLICATE_RELIC';
        if (s.relics.length >= 4) return 'RELIC_SLOTS_FULL';
        return p.gold < o.price ? 'INSUFFICIENT_GOLD' : null;
      }
      case 'SHOP_BUY_CONSUMABLE': {
        const o = shop.consumableOffers.find((x) => x.id === a.offerId);
        if (!o) return 'OFFER_NOT_FOUND';
        if (o.sold) return 'OFFER_SOLD';
        if (a.replaceSlot !== undefined && a.replaceSlot !== 0 && a.replaceSlot !== 1)
          return 'TARGET_NOT_ELIGIBLE';
        if (s.belt.every(Boolean) && a.replaceSlot === undefined) return 'BELT_FULL';
        return p.gold < o.price ? 'INSUFFICIENT_GOLD' : null;
      }
      case 'SHOP_SELL_RELIC':
        return has(s, a.relicId) ? null : 'OFFER_NOT_FOUND';
      case 'SHOP_REROLL':
        return shop.rerollCount >= 3 ? 'REROLL_LIMIT' : p.gold < rerollCost(s) ? 'INSUFFICIENT_GOLD' : null;
      case 'SHOP_APPLY_SERVICE': {
        const o = shop.serviceOffers.find((x) => x.serviceId === a.serviceId);
        if (!o) return 'OFFER_NOT_FOUND';
        if (
          a.serviceId === 'banish'
            ? shop.banishesBought >= 1 || s.banishCount >= 2
            : shop.enchantmentsBought >= 2
        )
          return a.serviceId === 'banish' ? 'BANISH_LIMIT' : 'SERVICE_LIMIT';
        if (
          s.banishedIdentities.includes(a.targetIdentity) ||
          s.persistentEnchantments[a.targetIdentity] === a.serviceId ||
          !floorDefinition(shop.forNextFloor).cards.some(
            (c) => c.identity === a.targetIdentity && c.kind === o.eligibleTargetKind,
          )
        )
          return 'TARGET_NOT_ELIGIBLE';
        return p.gold < o.price ? 'INSUFFICIENT_GOLD' : null;
      }
      default:
        return 'INVALID_PHASE';
    }
  }
  if (s.phase !== 'playing' || !r) return 'INVALID_PHASE';
  if (
    ['RESOLVE_MONSTER', 'EQUIP_WEAPON', 'USE_POTION', 'USE_KEEPSAKE_EXCHANGE', 'USE_MASTER_KEY'].includes(
      a.type,
    ) &&
    !('cardId' in a)
  )
    return 'CARD_NOT_FOUND';
  if ('cardId' in a) {
    const error = targetReason(s, a.cardId);
    if (error) return error;
  }
  switch (a.type) {
    case 'AVOID_ROOM':
      return avoidReason(s);
    case 'RESOLVE_MONSTER':
      if (s.cards[a.cardId].kind !== 'monster') return 'WRONG_CARD_KIND';
      if (a.method === 'barehanded') return null;
      if (a.method !== 'armed') return 'TARGET_NOT_ELIGIBLE';
      if (!p.weapon) return 'NO_WEAPON_EQUIPPED';
      return armedEligibility(s, s.cards[a.cardId].rank).legal ? null : 'WEAPON_CAP_EXCEEDED';
    case 'EQUIP_WEAPON':
      return s.cards[a.cardId].kind === 'weapon' ? null : 'WRONG_CARD_KIND';
    case 'USE_POTION':
      return s.cards[a.cardId].kind === 'potion' ? null : 'WRONG_CARD_KIND';
    case 'USE_KEEPSAKE_EXCHANGE':
      if (!isDescentMode(s.mode) || p.keepsakeId !== 'skeleton-key') return 'TARGET_NOT_ELIGIBLE';
      if (r.committed) return 'EXCHANGE_REQUIRES_PRECOMMIT';
      return s.floorCounters.skeletonKeyUsed
        ? 'EXCHANGE_ALREADY_USED'
        : !s.drawPile.length
          ? 'EMPTY_DRAW_PILE'
          : null;
    case 'USE_MASTER_KEY':
      if (!isDescentMode(s.mode) || !has(s, 'master-key')) return 'TARGET_NOT_ELIGIBLE';
      if (!r.committed) return 'EXCHANGE_REQUIRES_COMMIT';
      return r.masterKeyUsed ? 'EXCHANGE_ALREADY_USED' : !s.drawPile.length ? 'EMPTY_DRAW_PILE' : null;
    case 'USE_KEEPSAKE_REROLL_ROOM':
      if (!isDescentMode(s.mode) || p.keepsakeId !== 'loaded-die') return 'TARGET_NOT_ELIGIBLE';
      if (r.committed) return 'EXCHANGE_REQUIRES_PRECOMMIT';
      if (r.isTerminalRoom || !s.drawPile.length) return 'EMPTY_DRAW_PILE';
      return s.floorCounters.loadedDieUsed ? 'EXCHANGE_ALREADY_USED' : null;
    case 'USE_CONSUMABLE': {
      if ((a.slot !== 0 && a.slot !== 1) || !s.belt[a.slot] || !isDescentMode(s.mode))
        return 'CONSUMABLE_MISSING';
      const id = s.belt[a.slot]!.definitionId,
        target = a.targetCardId;
      if (id === 'transposition' || id === 'execution-seal') {
        if (!target) return 'CONSUMABLE_INVALID_TARGET';
        const e = targetReason(s, target);
        if (e) return e;
        const c = s.cards[target];
        if (id === 'transposition') return s.drawPile.length ? null : 'EMPTY_DRAW_PILE';
        return c.kind === 'monster' && c.rank <= 8 ? null : 'CONSUMABLE_INVALID_TARGET';
      }
      if (target !== undefined) return 'CONSUMABLE_INVALID_TARGET';
      if (id === 'smoke-bomb') return avoidReason(s, true);
      if (
        (id === 'stone-skin' && p.guard === maxGuardFor(s)) ||
        (id === 'healing-salve' && p.hp === p.maxHp) ||
        (id === 'reforge-scroll' && p.weapon?.cap == null) ||
        (id === 'phoenix-ash' && s.floorCounters.phoenixAshArmed) ||
        (id === 'oracles-eye' &&
          (r.oraclesEyeActive || (!r.concealedCardId && s.drawPile.length <= drawRevealCount(s))))
      )
        return 'CONSUMABLE_NOT_USEFUL';
      return null;
    }
    default:
      return 'INVALID_PHASE';
  }
}
export const canAvoid = (s: RunState) =>
  !validateAction(s, { type: 'AVOID_ROOM', expectedRevision: s.revision });
export function getLegalActions(s: RunState): GameAction[] {
  const out: GameAction[] = [],
    expectedRevision = s.revision;
  const add = (a: GameAction) => {
    if (!validateAction(s, a)) out.push(a);
  };
  if (s.outcome) return out;
  if (s.phase === 'playing' && s.room) {
    for (const cardId of s.room.cardIds) {
      if (cardId === s.room.concealedCardId) continue;
      const c = s.cards[cardId];
      if (c.kind === 'monster') {
        add({ type: 'RESOLVE_MONSTER', cardId, method: 'armed', expectedRevision });
        add({ type: 'RESOLVE_MONSTER', cardId, method: 'barehanded', expectedRevision });
      } else add({ type: c.kind === 'potion' ? 'USE_POTION' : 'EQUIP_WEAPON', cardId, expectedRevision });
      if (s.player.keepsakeId === 'skeleton-key')
        add({ type: 'USE_KEEPSAKE_EXCHANGE', cardId, expectedRevision });
      if (has(s, 'master-key')) add({ type: 'USE_MASTER_KEY', cardId, expectedRevision });
    }
    add({ type: 'AVOID_ROOM', expectedRevision });
    add({ type: 'USE_KEEPSAKE_REROLL_ROOM', expectedRevision });
    for (const slot of [0, 1] as const) {
      const id = s.belt[slot]?.definitionId;
      if (id === 'execution-seal' || id === 'transposition')
        for (const targetCardId of s.room.cardIds)
          add({ type: 'USE_CONSUMABLE', slot, targetCardId, expectedRevision });
      else if (id) add({ type: 'USE_CONSUMABLE', slot, expectedRevision });
    }
  } else if (s.phase === 'shrine' && s.shrine) {
    for (const option of ['offer-a', 'offer-b', 'leave'] as const)
      add({ type: 'CHOOSE_SHRINE', option, expectedRevision });
  } else if (s.scout) {
    add({ type: 'SCOUT_CONFIRM', expectedRevision });
    if (!s.scout.swapUsed)
      for (let i = 0; i < s.scout.cardIds.length; i++)
        for (let j = i + 1; j < s.scout.cardIds.length; j++)
          add({ type: 'SCOUT_SWAP', indexA: i, indexB: j, expectedRevision });
  } else if (s.shop) {
    const shop = s.shop;
    add({ type: 'ADVANCE_FLOOR', expectedRevision });
    for (const { id: choice } of CAMPFIRE_CHOICES) add({ type: 'CHOOSE_CAMPFIRE', choice, expectedRevision });
    for (const o of shop.relicOffers) add({ type: 'SHOP_BUY_RELIC', offerId: o.id, expectedRevision });
    for (const o of shop.consumableOffers) {
      if (s.belt.every(Boolean))
        for (const replaceSlot of [0, 1] as const)
          add({ type: 'SHOP_BUY_CONSUMABLE', offerId: o.id, expectedRevision, replaceSlot });
      else add({ type: 'SHOP_BUY_CONSUMABLE', offerId: o.id, expectedRevision });
    }
    for (const r of s.relics) add({ type: 'SHOP_SELL_RELIC', relicId: r.definitionId, expectedRevision });
    for (const o of shop.serviceOffers)
      if (o.price <= s.player.gold)
        for (const c of floorDefinition(shop.forNextFloor).cards)
          if (c.kind === o.eligibleTargetKind)
            add({
              type: 'SHOP_APPLY_SERVICE',
              serviceId: o.serviceId,
              targetIdentity: c.identity,
              expectedRevision,
            });
    add({ type: 'SHOP_REROLL', expectedRevision });
  }
  return out;
}
export const legalActions = getLegalActions;
