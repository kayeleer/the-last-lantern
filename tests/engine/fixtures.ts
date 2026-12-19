import { expect } from 'vitest';
import { CARD_BY_ID } from '../../src/content';
import {
  createRun,
  reduceGame,
  computeCardPreview,
  dealRoom,
  type ClassId,
  type GameAction,
  type RunState,
  type RelicId,
  type ConsumableId,
} from '../../src/engine';
import { Tx, draft, type Draft } from '../../src/engine/internal';
import { openShop } from '../../src/engine/economy/shop';

type WithoutRevision<T> = T extends GameAction ? Omit<T, 'expectedRevision'> : never;
export type Command = WithoutRevision<GameAction>;
export function act(s: RunState, a: Command) {
  const action = { ...a, expectedRevision: s.revision } as GameAction;
  const snapshot = JSON.stringify(s),
    preview = computeCardPreview(s, action),
    result = reduceGame(s, action);
  expect(JSON.stringify(s)).toBe(snapshot);
  if (!result.accepted) throw Error(a.type + ' rejected ' + result.reason);
  const next = result.state;
  expect(preview).toMatchObject({
    legal: true,
    hpAfter: next.player.hp,
    guardAfter: next.player.guard,
    goldDelta: next.player.gold - s.player.gold,
    scoreDelta: next.score - s.score,
    capAfter: next.player.weapon?.cap ?? null,
    lethal: next.outcome === 'defeat',
  });
  return draft(next);
}
export const fight = (s: RunState, cardId: string, method: 'armed' | 'barehanded' = 'armed') =>
  act(s, { type: 'RESOLVE_MONSTER', cardId, method });
export const equip = (s: RunState, cardId: string) => act(s, { type: 'EQUIP_WEAPON', cardId });
export const drink = (s: RunState, cardId: string) => act(s, { type: 'USE_POTION', cardId });
export const avoid = (s: RunState) => act(s, { type: 'AVOID_ROOM' });
export function arrange(
  ids: string[],
  cls: ClassId | 'classic' | 'classic-strict' = 'warden',
  items: RelicId[] = [],
) {
  const s = draft(
    createRun(
      cls === 'classic' || cls === 'classic-strict'
        ? { seed: 'test', mode: cls }
        : { seed: 'test', mode: 'descent', classId: cls },
    ),
  );
  s.cards = Object.fromEntries(ids.map((id) => [id, { ...CARD_BY_ID[id] }]));
  if (s.player.weapon) {
    const id = s.player.weapon.cardId;
    s.cards[id] = {
      id,
      identity: id,
      kind: 'weapon',
      suit: 'diamonds',
      rank: cls === 'warden' || cls === 'hexblade' ? 4 : 3,
      isClassStarter: true,
      enchantment: cls === 'hexblade' ? 'serrate' : null,
      carriedFromPrevRoom: false,
      elite: null,
    };
  }
  s.drawPile = ids.slice();
  s.room = null;
  relics(s, items);
  dealRoom(new Tx(s));
  return s;
}
export function relics(s: Draft, ids: RelicId[]) {
  s.relics = ids.map((definitionId) => ({
    id: definitionId,
    definitionId,
    purchasePrice: 6,
    roomCounters: {},
    floorCounters: {},
  }));
}
export function item(s: Draft, definitionId: ConsumableId, targetCardId?: string) {
  s.belt[0] = { id: definitionId, definitionId };
  return act(s, { type: 'USE_CONSUMABLE', slot: 0, targetCardId });
}
export function merchant(floor = 1, seed = 'test') {
  const s = draft(createRun({ seed, mode: 'descent' }));
  s.player.gold = 100;
  s.floor = floor;
  s.room = null;
  openShop(new Tx(s));
  return s;
}
