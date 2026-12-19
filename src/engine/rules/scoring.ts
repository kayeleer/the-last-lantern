import { CHALLENGE_BY_ID, STAKE_BY_ID } from '../../content';
import type { LanternStreakTier, RunState } from '../types';
export function lanternStreak(count: number) {
  const i = Math.min(5, Math.max(0, count));
  const tiers: LanternStreakTier[] = ['none', 'spark', 'kindle', 'blaze', 'inferno', 'radiant'];
  return { tier: tiers[i], bonus: [0, 25, 30, 35, 40, 50][i] };
}
export function threat(s: RunState, ids: readonly string[]) {
  return ids.reduce((a, id) => a + (s.cards[id].kind === 'monster' ? s.cards[id].rank : 0), 0);
}
export function classicScore(s: RunState) {
  if (s.player.hp === 0) return -(threat(s, s.drawPile) + threat(s, s.room?.cardIds ?? [])) || 0;
  return (
    s.player.hp +
    (s.player.hp === 20 && s.stats.lastResolvedCardKind === 'potion'
      ? (s.stats.lastResolvedCardRank ?? 0)
      : 0)
  );
}
export const floorClearScore = (s: RunState) =>
  250 * s.floor + (s.activeBossId ? 500 : 0) + 20 * s.player.hp + Math.min(250, 5 * s.player.gold);
export const descentScore = (s: RunState) => {
  const stakeBps = Math.round(STAKE_BY_ID[s.stake].scoreMultiplier * 100);
  const challengeBps = s.challengeId
    ? Math.round(CHALLENGE_BY_ID[s.challengeId].scoreMultiplier * 100)
    : 100;
  return Math.floor((s.stats.totalScore * stakeBps * challengeBps) / 10000);
};
