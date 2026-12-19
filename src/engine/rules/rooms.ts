import { has, hasSet, Tx } from '../internal';
import { isDescentMode, type RunState } from '../types';

export const isTerminalRoom = (s: RunState) => s.room?.isTerminalRoom ?? false;
function carry(tx: Tx, id: string, value: boolean) {
  const c = tx.s.cards[id];
  if (c.carriedFromPrevRoom !== value) tx.s.cards[id] = { ...c, carriedFromPrevRoom: value };
}
export function dealRoom(tx: Tx, carriedCardId: string | null = null, consecutiveAvoids = 0) {
  const s = tx.s,
    prev = s.room,
    cardIds = carriedCardId ? [carriedCardId] : [];
  if (carriedCardId) carry(tx, carriedCardId, true);
  cardIds.push(...s.drawPile.splice(0, 4 - cardIds.length));
  const isTerminalRoom = !s.drawPile.length,
    concealedCardId = !isTerminalRoom && s.activeBossId === 'veiled-widow' ? cardIds.at(-1)! : null;
  const committedRoomNumber = prev?.committedRoomNumber ?? 0,
    presentedRoomIndex = (prev?.presentedRoomIndex ?? 0) + 1;
  s.room = {
    cardIds,
    isTerminalRoom,
    concealedCardId,
    carriedCardId,
    committedRoomNumber,
    presentedRoomIndex,
    committed: false,
    resolvedInRoom: 0,
    requiredResolutions: isTerminalRoom ? cardIds.length : 3,
    potionUsedInRoom: false,
    cleanKillsInRoom: 0,
    cleanRoomBonusAwarded: false,
    previousRoomAvoided: consecutiveAvoids > 0,
    consecutiveAvoids,
    crimsonCovenantArmed: false,
    crimsonCovenantUsed: false,
    quicksilverHiltUsed: false,
    crownOfAvariceUsed: false,
    pitFightersBeltUsed: false,
    goldenFangUsed: false,
    masterKeyUsed: false,
    hollowKingBreakUsed: false,
    mourningBellResolved: false,
    oraclesEyeActive: false,
  };
  tx.emit({
    type: 'ROOM_DEALT',
    roomIndex: presentedRoomIndex,
    committedRoomNumber,
    cardIds: [...cardIds],
    isTerminalRoom,
    concealedCardId,
  });
}
export function avoidRoom(tx: Tx, smoke = false) {
  const s = tx.s,
    r = s.room!,
    f = s.floorCounters,
    n = r.consecutiveAvoids + 1;
  f.avoidedAnyRoom = true;
  s.stats.roomsAvoided++;
  f.forcedCommitAfterDoubleAvoid = n === 2;
  if (smoke) f.smokeBombAvoidUsedThisFloor = true;
  else if (n === 2) {
    f.crookedCompassUsed = true;
    tx.step('crooked-compass', 'rule', 0, 1);
  }
  if (r.carriedCardId) carry(tx, r.carriedCardId, false);
  s.drawPile.push(...r.cardIds);
  tx.emit({ type: 'ROOM_AVOIDED', cardIds: r.cardIds, consecutiveAvoids: n });
  if (s.player.classId === 'cutpurse' && !f.cutpurseAvoidBonusUsed) {
    f.cutpurseAvoidBonusUsed = true;
    tx.gold(3, 'cutpurse');
    tx.guard(2, 'cutpurse');
  }
  if (has(s, 'smoke-stained-cloak') && f.smokeCloakUsed < 3) {
    f.smokeCloakUsed++;
    tx.guard(2, 'smoke-stained-cloak');
  }
  if (hasSet(s, 'shadow-scoundrel', 2) && !f.shadowSetGuardUsed) {
    f.shadowSetGuardUsed = true;
    tx.guard(2, 'shadow-scoundrel-set-2');
  }
  dealRoom(tx, null, n);
}
export function rerollRoom(tx: Tx) {
  const s = tx.s,
    r = s.room!,
    f = s.floorCounters;
  f.loadedDieUsed = true;
  if (r.carriedCardId) carry(tx, r.carriedCardId, false);
  s.drawPile.push(...r.cardIds);
  tx.emit({ type: 'ROOM_REROLLED', cardIds: [...r.cardIds] });
  tx.step('loaded-die', 'rule', 0, 1);
  dealRoom(tx, null, r.consecutiveAvoids);
}
export function exchange(tx: Tx, id: string, sourceId: string) {
  const s = tx.s,
    r = s.room!,
    next = s.drawPile.shift()!;
  carry(tx, id, false);
  if (r.carriedCardId === id) r.carriedCardId = null;
  r.cardIds[r.cardIds.indexOf(id)] = next;
  s.drawPile.push(id);
  s.stats.cardsExchanged++;
  tx.emit({ type: 'CARD_EXCHANGED', sourceId, outCardId: id, inCardId: next });
}
export function reveal(tx: Tx, reason: 'oracles-eye' | 'veiled-widow-lift') {
  const r = tx.s.room!;
  if (r.concealedCardId) tx.emit({ type: 'CARD_REVEALED', cardId: r.concealedCardId, reason });
  r.concealedCardId = null;
}
export function commitRoom(tx: Tx) {
  const s = tx.s,
    r = s.room!,
    f = s.floorCounters;
  if (r.committed) return;
  r.committed = true;
  r.committedRoomNumber++;
  f.forcedCommitAfterDoubleAvoid = false;
  tx.emit({ type: 'ROOM_COMMITTED', committedRoomNumber: r.committedRoomNumber });
  if (isDescentMode(s.mode) && f.pendingEchoHeal) {
    tx.heal(f.pendingEchoHeal, 'echo');
    f.pendingEchoHeal = 0;
  }
}
export function finishResolution(tx: Tx, id: string) {
  const s = tx.s,
    r = s.room!,
    c = s.cards[id];
  s.stats.lastResolvedCardKind = c.kind;
  s.stats.lastResolvedCardRank = c.rank;
  r.cardIds.splice(r.cardIds.indexOf(id), 1);
  r.resolvedInRoom++;
  carry(tx, id, false);
  reveal(tx, 'veiled-widow-lift');
  if (!s.player.hp || r.resolvedInRoom < r.requiredResolutions) return false;
  s.stats.roomsCleared++;
  const carriedCardId = r.cardIds[0] ?? null;
  tx.emit({ type: 'ROOM_CLEARED', committedRoomNumber: r.committedRoomNumber, carriedCardId });
  if (isDescentMode(s.mode)) {
    if (s.activeBossId === 'toll-collector' && s.floorCounters.tollCollectorUsed < 4) {
      s.floorCounters.tollCollectorUsed++;
      tx.gold(-2, 'toll-collector');
    }
    tx.gold(1, 'room-clear');
    tx.score(30, 'room-clear');
  }
  if (carriedCardId) {
    dealRoom(tx, carriedCardId);
    return false;
  }
  return true;
}
