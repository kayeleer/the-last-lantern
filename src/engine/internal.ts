import { isDescentMode, type CalculationStep, type RelicArchetype, type RelicId, type RunState } from './types';
import type { GameEvent, GameEventPayload } from './events';
import {
  BOSSES,
  CHALLENGES,
  CLASSES,
  CONSUMABLES,
  ELITES,
  KEEPSAKES,
  maxGuardForStake,
  RELIC_BY_ID,
  RELICS,
  SERVICES,
  SET_BONUSES,
  SHRINES,
  STAKES,
  CAMPFIRE_CHOICES,
} from '../content';

export type Mutable<T> = { -readonly [K in keyof T]: Mutable<T[K]> };
export type Draft = Mutable<RunState>;
type Trigger = Extract<GameEventPayload, { type: 'TRIGGER_ACTIVATED' }>;
const sources = new Map<string, [Trigger['sourceKind'], string]>();
for (const [kind, list] of [
  ['class', CLASSES],
  ['boss', BOSSES],
  ['keepsake', KEEPSAKES],
  ['relic', RELICS],
  ['consumable', CONSUMABLES],
  ['enchantment', SERVICES],
  ['campfire', CAMPFIRE_CHOICES],
  ['rule', CHALLENGES],
  ['rule', STAKES],
  ['relic', SET_BONUSES],
  ['floor', ELITES],
  ['campfire', SHRINES],
] as const)
  for (const x of list) sources.set(x.id, [kind, x.name]);
sources.set('endless-depth', ['floor', 'Endless Depth']);

// Share immutable card definitions and prior history. Replace a card when its carry flag changes.
export function draft(s: RunState): Draft {
  const w = s.player.weapon;
  return {
    ...s,
    player: { ...s.player, weapon: w && { ...w, slainMonsters: [...w.slainMonsters] } },
    room: s.room && { ...s.room, cardIds: [...s.room.cardIds] },
    drawPile: [...s.drawPile],
    discardPile: [...s.discardPile],
    cards: { ...s.cards },
    floorCounters: { ...s.floorCounters },
    streak: { ...s.streak },
    rng: { ...s.rng },
    stats: {
      ...s.stats,
      bossesDefeated: [...s.stats.bossesDefeated],
      floorScores: [...s.stats.floorScores],
      relicsDiscovered: [...s.stats.relicsDiscovered],
    },
    relics: [...s.relics],
    belt: [...s.belt],
    bossSchedule: [...s.bossSchedule],
    persistentEnchantments: { ...s.persistentEnchantments },
    banishedIdentities: [...s.banishedIdentities],
    shop: s.shop && {
      ...s.shop,
      relicOffers: s.shop.relicOffers.map((x) => ({ ...x })),
      consumableOffers: s.shop.consumableOffers.map((x) => ({ ...x })),
      serviceOffers: s.shop.serviceOffers.map((x) => ({ ...x })),
      soldRelicIdsThisVisit: [...s.shop.soldRelicIdsThisVisit],
    },
    scout: s.scout && {
      ...s.scout,
      cardIds: [...s.scout.cardIds],
      fullDeckOrder: [...s.scout.fullDeckOrder],
    },
    shrine: s.shrine && { ...s.shrine },
    history: [...s.history],
  } as Draft;
}
export const has = (s: RunState, id: RelicId) =>
  isDescentMode(s.mode) && s.relics.some((r) => r.definitionId === id);
export const maxGuardFor = (s: RunState): number => maxGuardForStake(s.stake);
export const archetypeCount = (s: RunState, arch: RelicArchetype): number =>
  isDescentMode(s.mode)
    ? s.relics.filter((r) => RELIC_BY_ID[r.definitionId].archetype === arch).length
    : 0;
export const hasSet = (s: RunState, arch: RelicArchetype, tier: 2 | 3): boolean =>
  archetypeCount(s, arch) >= tier;
export const drawRevealCount = (s: RunState): number =>
  (has(s, 'thiefs-lantern') ? 2 : 0) + Number(hasSet(s, 'shadow-scoundrel', 3));
export class Tx {
  events: GameEvent[] = [];
  trace: CalculationStep[] = [];
  constructor(public s: Draft) {}
  emit(event: GameEventPayload) {
    this.events.push({ ...event, txId: this.s.revision, seq: this.events.length });
  }
  step(sourceId: string, stat: CalculationStep['stat'], before: number, after: number, note?: string) {
    const [sourceKind, label] = sources.get(sourceId) ?? ['rule', sourceId.replaceAll('-', ' ')];
    const delta = after - before;
    this.trace.push({ sourceId, label, stat, delta, before, after, ...(note ? { note } : {}) });
    this.emit({
      type: 'TRIGGER_ACTIVATED',
      sourceId,
      sourceKind,
      label,
      stat: stat === 'rule' || stat === 'overheal' ? 'status' : stat,
      delta,
      before,
      after,
    });
  }
  guard(amount: number, reason: string) {
    const p = this.s.player,
      before = p.guard;
    p.guard = Math.max(0, Math.min(maxGuardFor(this.s), p.guard + amount));
    this.step(reason, 'guard', before, p.guard);
    if (before !== p.guard) this.emit({ type: 'GUARD_CHANGED', before, after: p.guard, reason });
  }
  heal(amount: number, source: string) {
    const p = this.s.player,
      before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    this.s.stats.actualHpRestored += p.hp - before;
    this.step(source, 'hp', before, p.hp);
    return p.hp - before;
  }
  gold(amount: number, reason: string) {
    const { player: p, stats } = this.s,
      before = p.gold;
    p.gold = Math.max(0, p.gold + amount);
    stats.goldEarned += Math.max(0, p.gold - before);
    if (reason !== 'toll-collector') stats.goldSpent += Math.max(0, before - p.gold);
    stats.peakGoldHeld = Math.max(stats.peakGoldHeld, p.gold);
    this.step(reason, 'gold', before, p.gold);
    if (before !== p.gold) this.emit({ type: 'GOLD_CHANGED', before, after: p.gold, reason });
  }
  score(amount: number, source: string) {
    if (!isDescentMode(this.s.mode)) return;
    const before = this.s.stats.totalScore;
    this.s.score = this.s.stats.totalScore += amount;
    this.step(source, 'score', before, this.s.score);
  }
}
