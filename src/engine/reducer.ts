import { cardDisplayName, CONSUMABLE_BY_ID } from '../content';
import type { GameAction } from './actions';
import type { TransitionResult } from './events';
import { applyShopAction, openShop } from './economy/shop';
import { draft, Tx } from './internal';
import { getLegalActions, validateAction } from './legalActions';
import { equipWeapon, resolveCombat } from './rules/combat';
import { endlessBossForFloor, finishFloor } from './rules/floors';
import { resolvePotion } from './rules/potions';
import { avoidRoom, commitRoom, exchange, finishResolution, rerollRoom, reveal } from './rules/rooms';
import { classicScore, descentScore, threat } from './rules/scoring';
import { applyShrineOption, openShrine } from './rules/shrines';
import { isDescentMode, type RunState } from './types';

function consume(tx: Tx, a: Extract<GameAction, { type: 'USE_CONSUMABLE' }>) {
  const s = tx.s,
    item = s.belt[a.slot]!,
    id = item.definitionId;
  s.belt[a.slot] = null;
  tx.emit({ type: 'CONSUMABLE_USED', slot: a.slot, definitionId: id, targetCardId: a.targetCardId ?? null });
  switch (id) {
    case 'stone-skin':
      tx.guard(5, id);
      break;
    case 'healing-salve':
      tx.heal(4, id);
      break;
    case 'reforge-scroll': {
      const w = s.player.weapon!;
      tx.emit({ type: 'WEAPON_CAP_CHANGED', cardId: w.cardId, before: w.cap, after: null, preserved: false });
      w.cap = null;
      break;
    }
    case 'smoke-bomb':
      avoidRoom(tx, true);
      break;
    case 'oracles-eye':
      s.room!.oraclesEyeActive = true;
      reveal(tx, id);
      break;
    case 'transposition':
      exchange(tx, a.targetCardId!, id);
      break;
    case 'phoenix-ash':
      s.floorCounters.phoenixAshArmed = true;
      break;
    case 'execution-seal': {
      const cardId = a.targetCardId!;
      commitRoom(tx);
      s.discardPile.push(cardId);
      s.stats.monstersDefeated++;
      tx.score(10 * s.cards[cardId].rank, 'execution-seal');
      tx.emit({ type: 'MONSTER_DEFEATED', cardId, method: id, attachedToWeapon: false, cleanKill: false });
      return cardId;
    }
  }
}
function play(tx: Tx, a: GameAction) {
  const s = tx.s;
  switch (a.type) {
    case 'USE_KEEPSAKE_EXCHANGE':
      s.floorCounters.skeletonKeyUsed = true;
      exchange(tx, a.cardId, 'skeleton-key');
      break;
    case 'USE_MASTER_KEY':
      s.room!.masterKeyUsed = true;
      exchange(tx, a.cardId, 'master-key');
      break;
    case 'USE_KEEPSAKE_REROLL_ROOM':
      rerollRoom(tx);
      break;
    case 'CHOOSE_SHRINE':
      applyShrineOption(tx, a.option);
      break;
    case 'AVOID_ROOM':
      avoidRoom(tx);
      break;
    case 'USE_CONSUMABLE':
      return consume(tx, a);
    case 'ENTER_ENDLESS':
      s.isEndless = true;
      s.outcome = null;
      if (s.bossSchedule.length <= s.floor) {
        s.bossSchedule.push(endlessBossForFloor(s.seed, s.floor + 1, s.activeBossId));
      }
      openShop(tx);
      break;
    case 'RESOLVE_MONSTER':
    case 'EQUIP_WEAPON':
    case 'USE_POTION': {
      commitRoom(tx);
      const c = s.cards[a.cardId];
      if (a.type === 'RESOLVE_MONSTER') resolveCombat(tx, c, a.method);
      else if (a.type === 'EQUIP_WEAPON') equipWeapon(tx, c);
      else resolvePotion(tx, c);
      return c.id;
    }
    default:
      applyShopAction(tx, a);
  }
}
function label(s: RunState, a: GameAction) {
  const id = 'cardId' in a ? a.cardId : 'targetCardId' in a ? a.targetCardId : null;
  const c = id ? s.cards[id] : null;
  if (a.type === 'SHOP_BUY_CONSUMABLE')
    return (
      'Bought ' +
      CONSUMABLE_BY_ID[s.shop!.consumableOffers.find((o) => o.id === a.offerId)!.definitionId].name
    );
  const action =
    a.type === 'RESOLVE_MONSTER'
      ? a.method
      : a.type === 'USE_CONSUMABLE'
        ? CONSUMABLE_BY_ID[s.belt[a.slot]!.definitionId].name
        : a.type === 'SHOP_APPLY_SERVICE'
          ? a.serviceId
          : a.type === 'CHOOSE_CAMPFIRE'
            ? a.choice
            : a.type.toLowerCase().replaceAll('_', ' ');
  return action + (c ? ' ' + cardDisplayName(c.suit, c.rank) : '');
}
function alternative(s: RunState) {
  for (const a of getLegalActions(s)) {
    const result = transition(s, a, false).result;
    if (result.accepted && result.state.player.hp > 0)
      return label(s, a) + ' leaves ' + result.state.player.hp + ' HP.';
  }
  return null;
}
export function transition(
  state: RunState,
  a: GameAction,
  recap: boolean,
): { result: TransitionResult; tx?: Tx } {
  const reason = validateAction(state, a);
  if (reason)
    return {
      result: {
        accepted: false,
        state,
        reason,
        message: reason.toLowerCase().replaceAll('_', ' '),
        events: [],
      },
    };
  const s = draft(state),
    tx = new Tx(s),
    before = state.player;
  s.revision++;
  s.actionCount++;
  const id = play(tx, a);
  if (s.isTutorial) s.tutorialStep = Math.min(7, s.tutorialStep + 1);
  const cleared = !!id && finishResolution(tx, id);
  if (cleared) {
    finishFloor(tx);
    if (s.isEndless || s.floor < s.totalFloors) {
      if (s.isEndless && s.bossSchedule.length <= s.floor) {
        s.bossSchedule.push(endlessBossForFloor(s.seed, s.floor + 1, s.activeBossId));
      }
      openShop(tx);
    }
  }
  if (
    !cleared &&
    s.player.hp > 0 &&
    isDescentMode(s.mode) &&
    a.type !== 'CHOOSE_SHRINE' &&
    !s.floorCounters.shrineVisited &&
    s.room &&
    !s.room.committed &&
    s.room.committedRoomNumber === 3 &&
    !s.room.isTerminalRoom
  ) {
    openShrine(tx);
  }
  if (!s.player.hp || (cleared && !s.isEndless && s.floor === s.totalFloors)) {
    s.phase = s.outcome = s.player.hp ? 'victory' : 'defeat';
    s.score = isDescentMode(s.mode) ? descentScore(s) : classicScore(s);
    if (!isDescentMode(s.mode)) s.stats.totalScore = s.score;
    tx.emit({ type: 'RUN_ENDED', outcome: s.outcome, score: s.score });
  }
  const room = state.room;
  const roomNumber = room ? room.committedRoomNumber + Number(!room.committed) : 0;
  const eliteDrop = tx.events.find(
    (e): e is Extract<typeof e, { type: 'ELITE_BOUNTY' }> =>
      e.type === 'ELITE_BOUNTY' && e.droppedConsumable !== null,
  );
  const shrineItemAdded =
    a.type === 'CHOOSE_SHRINE' &&
    state.shrine &&
    ((state.shrine.shrineId === 'mender-fountain' && a.option === 'offer-b') ||
      (state.shrine.shrineId === 'whispering-obelisk' && a.option === 'offer-a'))
      ? state.shrine.rewardConsumableId
      : null;
  const foundConsumable = eliteDrop?.droppedConsumable ?? shrineItemAdded;
  s.history.push({
    revision: s.revision,
    floor: state.floor,
    roomNumber,
    summary:
      label(state, a) +
      (cleared && !s.floorCounters.armedAttacksOnFloor ? ' · No Steel' : '') +
      (cleared && !s.floorCounters.hpLostOnFloor ? ' · Untouched' : '') +
      (foundConsumable ? ' · Found ' + CONSUMABLE_BY_ID[foundConsumable].name : ''),
    hpBefore: before.hp,
    hpAfter: s.player.hp,
    guardBefore: before.guard,
    guardAfter: s.player.guard,
    goldDelta: s.player.gold - before.gold,
    ...(id ? { cardId: id } : {}),
  });
  if (s.outcome === 'defeat' && recap && a.type === 'RESOLVE_MONSTER') {
    const c = s.cards[a.cardId],
      damage = tx.events.find((e) => e.type === 'DAMAGE_APPLIED')!;
    const remainingRoomThreat = threat(s, s.room!.cardIds),
      remainingDeckThreat = threat(s, s.drawPile);
    s.defeatRecap = {
      lethalCardId: c.id,
      lethalCardLabel: cardDisplayName(c.suit, c.rank),
      lethalMethod: a.method,
      hpBefore: damage.hpBefore,
      incomingDamage: damage.rawDamage,
      guardBefore: damage.guardBefore,
      remainingRoomThreat,
      remainingDeckThreat,
      remainingMonsterThreat: remainingRoomThreat + remainingDeckThreat,
      survivalAlternative: alternative(state),
      lastActions: s.history.slice(-5),
      breakdown: tx.trace,
    };
  }
  return { result: { accepted: true, state: s, events: tx.events }, tx };
}
export function reduceGame(state: RunState, action: GameAction): TransitionResult {
  return transition(state, action, true).result;
}
