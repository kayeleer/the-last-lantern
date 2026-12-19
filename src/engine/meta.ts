import { ACHIEVEMENTS, CHALLENGE_BY_ID, CONSUMABLES, COSMETICS, SERVICES, stakeAtLeast, stakeTier } from '../content';
import { computeRunChecksum } from './replay';
import { isValidRunState } from './validation';
import {
  isDescentMode,
  SCHEMA_VERSION,
  type AchievementId,
  type ClassId,
  type EnchantmentId,
  type MetaProfile,
  type RunHistoryRecord,
  type RunState,
} from './types';

export function createDefaultProfile(): MetaProfile {
  return {
    schemaVersion: SCHEMA_VERSION,
    embers: 0,
    totalEmbersEarned: 0,
    totalRuns: 0,
    classicWins: 0,
    descentWins: 0,
    bloodMoonWins: 0,
    classicBestOfficial: null,
    classicBestStrict: null,
    classicStreak: 0,
    classicBestStreak: 0,
    descentBestScore: null,
    endlessBestFloor: 0,
    endlessBestScore: null,
    barehandedKillsLifetime: 0,
    hpRestoredLifetime: 0,
    roomsAvoidedLifetime: 0,
    unlockedClasses: ['warden'],
    unlockedCosmetics: [],
    discoveredRelics: [],
    defeatedBosses: [],
    discoveredEnchantments: [],
    discoveredConsumables: [],
    achievements: [],
    masteryBadges: [],
    completedChallenges: [],
    highestStakeByClass: {},
    bestScoreByClass: {},
    bestScoreByChallenge: {},
    tutorialCompleted: false,
    dailyClassicResults: {},
    dailyDescentResults: {},
    recentRuns: [],
  };
}
const union = <T>(a: readonly T[], b: readonly T[]) => [...new Set([...a, ...b])];
const best = (previous: number | null, value: number) =>
  previous === null ? value : Math.max(previous, value);
export function applyCompletedRun(
  p: MetaProfile,
  s: RunState,
  finishedAt = '1970-01-01T00:00:00.000Z',
): MetaProfile {
  if (!s.outcome || !isValidRunState(s)) return p;
  if (s.isTutorial) return s.outcome === 'victory' ? { ...p, tutorialCompleted: true } : p;
  const id = computeRunChecksum(s),
    dailyClassic = s.mode === 'daily-classic',
    dailyDescent = s.mode === 'daily-descent';
  if (
    p.recentRuns.some((r) => r.id === id) ||
    (dailyClassic && p.dailyClassicResults[s.seed]) ||
    (dailyDescent && p.dailyDescentResults[s.seed])
  )
    return p;
  const { stats: t, score, mode, stake, seed, outcome, challengeId, isEndless } = s,
    win = outcome === 'victory',
    descent = isDescentMode(mode),
    classId = s.player.classId;
  const record: RunHistoryRecord = {
    id,
    finishedAt,
    mode,
    challengeId,
    isEndless,
    stake,
    classId,
    seed,
    floorReached: s.floor,
    outcome,
    score,
    relics: s.relics.map((r) => r.definitionId),
  };
  const barehandedKillsLifetime = isEndless
      ? p.barehandedKillsLifetime
      : p.barehandedKillsLifetime + t.barehandedKills,
    hpRestoredLifetime = isEndless ? p.hpRestoredLifetime : p.hpRestoredLifetime + t.actualHpRestored,
    roomsAvoidedLifetime = isEndless ? p.roomsAvoidedLifetime : p.roomsAvoidedLifetime + t.roomsAvoided;
  const discoveredConsumables = union(
    p.discoveredConsumables,
    CONSUMABLES.filter(
      (c) =>
        s.history.some(
          (h) => h.summary === 'Bought ' + c.name || h.summary.includes('Found ' + c.name),
        ) || s.belt.some((item) => item?.definitionId === c.id),
    ).map((c) => c.id),
  );
  const discoveredEnchantments = union(
    p.discoveredEnchantments,
    SERVICES.filter((v) => v.id !== 'banish' && s.history.some((h) => h.summary === v.id)).map(
      (v) => v.id as EnchantmentId,
    ),
  );
  const nextDescentWins = p.descentWins + Number(descent && win && !isEndless);
  const unlockedClasses: ClassId[] = [...p.unlockedClasses];
  for (const [eligible, c] of [
    [barehandedKillsLifetime >= 8, 'pugilist'],
    [hpRestoredLifetime >= 40, 'apothecary'],
    [roomsAvoidedLifetime >= 5, 'cutpurse'],
    [discoveredEnchantments.length >= 2, 'hexblade'],
    [nextDescentWins > 0 || t.peakGoldHeld >= 25, 'gambler'],
  ] as const)
    if (eligible && !unlockedClasses.includes(c)) unlockedClasses.push(c);
  const defeatedBosses = union(p.defeatedBosses, t.bossesDefeated),
    discoveredRelics = union(p.discoveredRelics, t.relicsDiscovered);
  const achieved: Record<AchievementId, boolean> = {
    'first-blood': t.monstersDefeated > 0,
    'against-all-odds': !descent && win && s.player.hp === 1,
    'a-perfect-draught': !descent && score === 30,
    'no-steel':
      s.history.some((h) => h.summary.includes('· No Steel')) ||
      (win && !s.floorCounters.armedAttacksOnFloor),
    untouched:
      s.history.some((h) => h.summary.includes('· Untouched')) || (win && !s.floorCounters.hpLostOnFloor),
    'descending-order': t.maxWeaponKillChain >= 5,
    'waste-nothing': t.overhealGuardGained >= 15,
    'two-steps-ahead': t.cardsExchanged >= 6,
    'the-miser': t.peakGoldHeld >= 40,
    'blood-money': t.goldFromBarehanded >= 6,
    'master-of-the-crypt': defeatedBosses.length === 8,
    'last-light': descent && win,
    'blood-moon-rising': descent && win && stakeAtLeast(stake, 'blood-moon'),
    'the-collector': discoveredRelics.length === 24,
  };
  const achievements = union(
    p.achievements,
    ACHIEVEMENTS.filter((a) => achieved[a.id]).map((a) => a.id),
  );
  const newlyCompletedChallenge =
    mode === 'challenge' && win && challengeId && !p.completedChallenges.includes(challengeId);
  const completedChallenges = newlyCompletedChallenge
    ? [...p.completedChallenges, challengeId]
    : p.completedChallenges;
  const endlessDepthBonus = isEndless ? Math.max(0, s.floor - 5) * 10 : 0;
  const earned =
    (isEndless
      ? endlessDepthBonus
      : (descent
          ? t.floorScores.length * 5 + t.bossesDefeated.length * 10 + Number(win) * 25
          : Number(win) * 15) +
        (dailyClassic || dailyDescent ? 15 : 0) +
        (newlyCompletedChallenge && challengeId ? CHALLENGE_BY_ID[challengeId].bonusEmbers : 0)) +
    (discoveredRelics.length - p.discoveredRelics.length) * 3 +
    (achievements.length - p.achievements.length) * 10;
  const classicStreak = descent ? p.classicStreak : win ? p.classicStreak + 1 : 0;
  const masteryBadges = classId && win && !isEndless ? union(p.masteryBadges, [classId]) : p.masteryBadges;
  const highestStakeByClass = { ...p.highestStakeByClass };
  if (descent && win && !isEndless && classId) {
    const prevStake = highestStakeByClass[classId];
    if (!prevStake || stakeTier(stake) > stakeTier(prevStake)) highestStakeByClass[classId] = stake;
  }
  const bestScoreByClass = { ...p.bestScoreByClass };
  if (descent && !isEndless && mode !== 'challenge' && classId) {
    const prevScore = bestScoreByClass[classId];
    bestScoreByClass[classId] = prevScore === undefined ? score : Math.max(prevScore, score);
  }
  const bestScoreByChallenge = { ...p.bestScoreByChallenge };
  if (mode === 'challenge' && challengeId && !isEndless) {
    const prevScore = bestScoreByChallenge[challengeId];
    bestScoreByChallenge[challengeId] = prevScore === undefined ? score : Math.max(prevScore, score);
  }
  return {
    ...p,
    embers: p.embers + earned,
    totalEmbersEarned: p.totalEmbersEarned + earned,
    totalRuns: isEndless ? p.totalRuns : p.totalRuns + 1,
    classicWins: p.classicWins + Number(!descent && win),
    descentWins: nextDescentWins,
    bloodMoonWins: p.bloodMoonWins + Number(descent && win && !isEndless && stakeAtLeast(stake, 'blood-moon')),
    classicBestOfficial: mode === 'classic' ? best(p.classicBestOfficial, score) : p.classicBestOfficial,
    classicBestStrict: mode === 'classic-strict' ? best(p.classicBestStrict, score) : p.classicBestStrict,
    classicStreak,
    classicBestStreak: Math.max(classicStreak, p.classicBestStreak),
    descentBestScore:
      descent && !isEndless && mode !== 'challenge'
        ? best(p.descentBestScore, score)
        : p.descentBestScore,
    endlessBestFloor: isEndless ? Math.max(p.endlessBestFloor, s.floor) : p.endlessBestFloor,
    endlessBestScore: isEndless ? best(p.endlessBestScore, score) : p.endlessBestScore,
    barehandedKillsLifetime,
    hpRestoredLifetime,
    roomsAvoidedLifetime,
    unlockedClasses,
    achievements,
    masteryBadges,
    completedChallenges,
    highestStakeByClass,
    bestScoreByClass,
    bestScoreByChallenge,
    defeatedBosses,
    discoveredRelics,
    unlockedCosmetics: union(p.unlockedCosmetics, masteryBadges),
    discoveredConsumables,
    discoveredEnchantments,
    dailyClassicResults: dailyClassic
      ? { ...p.dailyClassicResults, [seed]: { score, outcome, seed } }
      : p.dailyClassicResults,
    dailyDescentResults: dailyDescent
      ? {
          ...p.dailyDescentResults,
          [seed]: { score, outcome, seed, classId: classId ?? 'warden', floorReached: s.floor },
        }
      : p.dailyDescentResults,
    recentRuns: [record, ...p.recentRuns],
  };
}
export const applyRunToProfile = applyCompletedRun;
export function purchaseCosmetic(p: MetaProfile, id: string): MetaProfile {
  const c = COSMETICS.find((x) => x.id === id);
  if (!c || !c.cost || p.embers < c.cost || p.unlockedCosmetics.includes(id)) return p;
  return { ...p, embers: p.embers - c.cost, unlockedCosmetics: [...p.unlockedCosmetics, id] };
}
