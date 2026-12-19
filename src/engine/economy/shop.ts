import { CARD_BY_ID, CONSUMABLES, RELICS, RELIC_BY_ID, SERVICES, stakeAtLeast } from '../../content';
import type { GameAction } from '../actions';
import { has, hasSet, Tx } from '../internal';
import { hashSeed } from '../random/hashSeed';
import { shuffle } from '../random/shuffle';
import {
  buildFloorDeck,
  dungeonSeed,
  prepareFloor,
  roomCount,
  startFloor,
  terminalRoomSize,
} from '../rules/floors';
import type { BanishImpactPreview, CampfireChoiceId, RelicInstance, RunState } from '../types';

export const rerollCost = (s: RunState) => {
  const freeRerolls = Number(has(s, 'merchants-ring')) + Number(hasSet(s, 'gilded-gambler', 2));
  if (s.shop!.rerollCount < freeRerolls) return 0;
  return 2 * (1 + s.shop!.rerollCount) + (stakeAtLeast(s.stake, 'hollow-purse') ? 1 : 0);
};
export const serviceDiscount = (s: RunState) => (s.player.keepsakeId === 'runic-chisel' ? 2 : 0);
export const sellPrice = (r: RelicInstance) =>
  Math.min(r.purchasePrice, Math.floor(RELIC_BY_ID[r.definitionId].price / 2));
const discounted = (s: RunState, price: number) =>
  has(s, 'merchants-ring') ? Math.max(3, price - 2) : price;
export const nextFloorCards = (s: RunState) =>
  buildFloorDeck(s.floor + 1, s.persistentEnchantments, s.banishedIdentities);
export function getBanishImpactPreview(s: RunState, cardIdentity: string): BanishImpactPreview {
  const nextFloor = s.shop?.forNextFloor ?? (s.isEndless ? s.floor + 1 : Math.min(5, s.floor + 1));
  const cards = buildFloorDeck(nextFloor, s.persistentEnchantments, s.banishedIdentities);
  const target = cards.find((c) => c.identity === cardIdentity && c.kind === 'monster');
  const currentCards = cards.length,
    nextCards = currentCards - Number(!!target),
    currentRooms = roomCount(currentCards),
    nextRooms = roomCount(nextCards);
  const bell = s.shop?.nextBossId === 'mourning-bell';
  const mourningBellImpact = !bell
    ? null
    : currentRooms === nextRooms
      ? 'The Bell schedule stays the same.'
      : nextRooms % 3 === 0
        ? 'The Bell now rings in the terminal room.'
        : currentRooms % 3 === 0
          ? 'The terminal Bell trigger is removed.'
          : 'The terminal room remains silent.';
  return {
    cardIdentity,
    threatRemoved: target?.rank ?? 0,
    nextFloor,
    currentCards,
    nextCards,
    currentRooms,
    nextRooms,
    currentTerminalSize: terminalRoomSize(currentCards),
    nextTerminalSize: terminalRoomSize(nextCards),
    mourningBellImpact,
  };
}
function inventory(tx: Tx) {
  const s = tx.s,
    shop = s.shop!;
  const allowed = RELICS.filter(
    (r) =>
      !has(s, r.id) &&
      !shop.soldRelicIdsThisVisit.includes(r.id) &&
      !(r.excludeFromFinalShop && !s.isEndless && shop.forNextFloor === s.totalFloors),
  );
  const seed = hashSeed([s.seed, 'shop', shop.forNextFloor, shop.rerollCount].join('|'));
  const relics = shuffle(allowed, seed),
    items = shuffle(CONSUMABLES, relics.state);
  s.rng.shop = items.state;
  shop.relicOffers = relics.cards
    .slice(0, 3)
    .map((r) => ({
      id: 'offer-' + s.nextInstanceId++,
      kind: 'relic',
      definitionId: r.id,
      basePrice: r.price,
      price: discounted(s, r.price),
      sold: false,
    }));
  shop.consumableOffers = items.cards
    .slice(0, 2)
    .map((c) => ({
      id: 'offer-' + s.nextInstanceId++,
      kind: 'consumable',
      definitionId: c.id,
      price: c.price,
      sold: false,
    }));
}
export function openShop(tx: Tx) {
  const s = tx.s,
    forNextFloor = s.floor + 1;
  s.phase = 'shop';
  s.shop = {
    forNextFloor,
    relicOffers: [],
    consumableOffers: [],
    serviceOffers: SERVICES.map((x) => ({
      id: 'service-' + x.id,
      kind: 'service',
      serviceId: x.id,
      price: Math.max(2, (x.id === 'banish' && s.banishCount ? 16 : x.price) - serviceDiscount(s)),
      eligibleTargetKind: x.eligibleTargetKind,
    })),
    rerollCount: 0,
    freeRerollUsed: false,
    enchantmentsBought: 0,
    banishesBought: 0,
    campfireChosen: null,
    soldRelicIdsThisVisit: [],
    nextBossId: s.bossSchedule[s.floor] ?? null,
    preparedNextFloorSeedState: dungeonSeed(s, forNextFloor),
  };
  inventory(tx);
}
export function chooseCampfire(tx: Tx, choice: CampfireChoiceId) {
  const s = tx.s,
    shop = s.shop!;
  shop.campfireChosen = choice;
  tx.emit({ type: 'CAMPFIRE_CHOSEN', choice });
  if (choice === 'scout') {
    const deck = prepareFloor(s, shop.forNextFloor);
    s.phase = 'scout';
    s.scout = {
      cardIds: deck.ids.slice(0, 8),
      cards: deck.cards,
      fullDeckOrder: deck.ids,
      swapUsed: false,
      targetFloor: shop.forNextFloor,
      nextBossId: shop.nextBossId,
    };
  }
}
export function applyShopAction(tx: Tx, a: GameAction) {
  const s = tx.s,
    shop = s.shop!;
  switch (a.type) {
    case 'SHOP_BUY_RELIC': {
      const offer = shop.relicOffers.find((o) => o.id === a.offerId)!,
        { definitionId, price } = offer;
      tx.gold(-price, 'relic-purchase');
      offer.sold = true;
      s.relics.push({
        id: 'relic-' + s.nextInstanceId++,
        definitionId,
        purchasePrice: price,
        roomCounters: {},
        floorCounters: {},
      });
      if (!s.stats.relicsDiscovered.includes(definitionId)) s.stats.relicsDiscovered.push(definitionId);
      tx.emit({ type: 'SHOP_RELIC_BOUGHT', relicId: definitionId, price });
      break;
    }
    case 'SHOP_SELL_RELIC': {
      const i = s.relics.findIndex((r) => r.definitionId === a.relicId),
        refund = sellPrice(s.relics.splice(i, 1)[0]);
      shop.soldRelicIdsThisVisit.push(a.relicId);
      tx.gold(refund, 'sale');
      tx.emit({ type: 'SHOP_RELIC_SOLD', relicId: a.relicId, refund });
      break;
    }
    case 'SHOP_BUY_CONSUMABLE': {
      const o = shop.consumableOffers.find((x) => x.id === a.offerId)!,
        slot = a.replaceSlot ?? (s.belt[0] ? 1 : 0);
      tx.gold(-o.price, 'belt-purchase');
      o.sold = true;
      s.belt[slot] = { id: 'item-' + s.nextInstanceId++, definitionId: o.definitionId };
      tx.emit({ type: 'SHOP_CONSUMABLE_BOUGHT', slot, definitionId: o.definitionId, price: o.price });
      break;
    }
    case 'SHOP_APPLY_SERVICE': {
      const { serviceId, targetIdentity } = a,
        offer = shop.serviceOffers.find((o) => o.serviceId === serviceId)!,
        price = offer.price;
      tx.gold(-price, 'service');
      if (serviceId === 'banish') {
        s.banishedIdentities.push(targetIdentity);
        s.banishCount++;
        shop.banishesBought++;
        offer.price = Math.max(2, 16 - serviceDiscount(s));
        delete s.persistentEnchantments[targetIdentity];
        if (s.pendingNextFloorDeck)
          s.pendingNextFloorDeck = s.pendingNextFloorDeck.filter(
            (id) => id !== CARD_BY_ID[targetIdentity].id,
          );
      } else {
        s.persistentEnchantments[targetIdentity] = serviceId;
        shop.enchantmentsBought++;
      }
      tx.emit({
        type: 'SHOP_SERVICE_APPLIED',
        serviceId,
        targetIdentity,
        enchantment: serviceId === 'banish' ? null : serviceId,
        price,
      });
      break;
    }
    case 'SHOP_REROLL': {
      const cost = rerollCost(s);
      if (!cost) shop.freeRerollUsed = true;
      else tx.gold(-cost, 'reroll');
      shop.rerollCount++;
      inventory(tx);
      tx.emit({ type: 'SHOP_REROLLED', cost, free: !cost });
      break;
    }
    case 'CHOOSE_CAMPFIRE':
      chooseCampfire(tx, a.choice);
      break;
    case 'SCOUT_SWAP': {
      const scout = s.scout!,
        { indexA: i, indexB: j } = a;
      for (const list of [scout.cardIds, scout.fullDeckOrder]) [list[i], list[j]] = [list[j], list[i]];
      scout.swapUsed = true;
      break;
    }
    case 'SCOUT_CONFIRM':
      s.pendingNextFloorDeck = s.scout!.fullDeckOrder;
      s.scout = null;
      s.phase = 'shop';
      break;
    case 'ADVANCE_FLOOR':
      startFloor(tx, shop.forNextFloor);
      return;
  }
  for (const offer of shop.relicOffers) if (!offer.sold) offer.price = discounted(s, offer.basePrice);
}
