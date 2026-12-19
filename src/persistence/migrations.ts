import {
  isDescentMode,
  CONTENT_VERSION,
  RULES_VERSION,
  SCHEMA_VERSION,
  type MetaProfile,
  type RunHistoryRecord,
  type RunState,
  type SaveEnvelope,
  type UserSettings,
} from '../engine/types';
import { createDefaultProfile } from '../engine/meta';
import { isValidRunState } from '../engine/validation';
import { COSMETICS, CLASSES, CHALLENGES, ACHIEVEMENTS, BOSSES, RELICS, CONSUMABLES, SERVICES, STAKES, stakeTier } from '../content';
import { checksum } from './checksum';
export const defaultSettings: UserSettings = {
  schemaVersion: SCHEMA_VERSION,
  themeId: 'crypt',
  cosmetics: {
    cardBackId: 'default',
    lanternFrameId: 'default',
    tableTrimId: 'default',
    masteryBadgeId: null,
  },
  masterVolume: 0.8,
  effectsVolume: 0.8,
  musicVolume: 0.45,
  muted: false,
  heartbeatEnabled: true,
  animationSpeed: 'normal',
  reducedMotion: false,
  disableShake: false,
  disableParticles: false,
  disableScanlines: false,
  highContrast: false,
  largerNumerals: false,
  confirmLethal: true,
  showHints: true,
};
export function createEnvelope<T>(payload: T): SaveEnvelope<T> {
  return {
    schemaVersion: SCHEMA_VERSION,
    rulesVersion: RULES_VERSION,
    contentVersion: CONTENT_VERSION,
    savedAt: new Date().toISOString(),
    checksum: checksum(JSON.stringify(payload)),
    payload,
  };
}
export function parseEnvelope<T>(raw: string | null, validate: (x: unknown) => x is T): T | null {
  if (!raw) return null;
  try {
    const e = JSON.parse(raw) as SaveEnvelope<unknown>;
    if (
      e.schemaVersion !== SCHEMA_VERSION ||
      e.rulesVersion !== RULES_VERSION ||
      e.contentVersion !== CONTENT_VERSION ||
      !Number.isFinite(Date.parse(e.savedAt)) ||
      e.checksum !== checksum(JSON.stringify(e.payload)) ||
      !validate(e.payload)
    )
      return null;
    return e.payload;
  } catch {
    return null;
  }
}
function shape(x: unknown, defaults: object) {
  return (
    !!x &&
    typeof x === 'object' &&
    Object.entries(defaults).every(([k, v]) => {
      const value = (x as Record<string, unknown>)[k];
      if (Array.isArray(v)) return Array.isArray(value);
      if (v === null) return value === null || Number.isFinite(value);
      if (typeof v === 'number') return Number.isFinite(value);
      if (typeof v === 'object') return !!value && typeof value === 'object' && !Array.isArray(value);
      return typeof value === typeof v;
    })
  );
}
export function validSettings(x: unknown): x is UserSettings {
  const s = x as UserSettings;
  if (
    !shape(s, defaultSettings) ||
    s.schemaVersion !== SCHEMA_VERSION ||
    !['crypt', 'neon', 'grid', 'velvet'].includes(s.themeId) ||
    !['normal', 'fast', 'instant'].includes(s.animationSpeed) ||
    ![s.masterVolume, s.effectsVolume, s.musicVolume].every((v) => v >= 0 && v <= 1)
  )
    return false;
  const c = s.cosmetics;
  return [
    ['card-back', c.cardBackId],
    ['lantern-frame', c.lanternFrameId],
    ['table-trim', c.tableTrimId],
    ['mastery-badge', c.masteryBadgeId],
  ].every(
    ([kind, id]) =>
      id === (kind === 'mastery-badge' ? null : 'default') ||
      COSMETICS.some((v) => v.id === id && v.kind === kind),
  );
}
const unique = (ids: readonly unknown[]) => new Set(ids).size === ids.length;
const nonNegInt = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0;

export function validHistory(x: unknown): x is RunHistoryRecord[] {
  return (
    Array.isArray(x) &&
    unique(x.map((r) => r?.id)) &&
    x.every((r) => {
      if (
        !r ||
        typeof r.id !== 'string' ||
        typeof r.seed !== 'string' ||
        typeof r.finishedAt !== 'string' ||
        typeof r.isEndless !== 'boolean' ||
        !Number.isInteger(r.score) ||
        !['classic', 'classic-strict', 'daily-classic', 'descent', 'daily-descent', 'challenge'].includes(
          r.mode,
        ) ||
        !STAKES.some((v) => v.id === r.stake) ||
        !['victory', 'defeat'].includes(r.outcome) ||
        !Array.isArray(r.relics) ||
        !unique(r.relics) ||
        !r.relics.every((id: string) => RELICS.some((v) => v.id === id))
      )
        return false;
      const descent = isDescentMode(r.mode);
      if (r.isEndless && (r.mode !== 'descent' || r.floorReached < 5)) return false;
      if (r.mode === 'challenge') {
        if (!CHALLENGES.some((c) => c.id === r.challengeId)) return false;
      } else if (r.challengeId !== null) {
        return false;
      }
      if (
        !Number.isInteger(r.floorReached) ||
        r.floorReached < 1 ||
        (!r.isEndless && r.floorReached > (descent ? 5 : 1))
      )
        return false;
      if (descent) return CLASSES.some((c) => c.id === r.classId);
      return r.classId === null && r.stake === 'torchlight' && r.relics.length === 0;
    })
  );
}
export function validProfile(x: unknown): x is MetaProfile {
  const p = x as MetaProfile;
  if (
    !shape(p, createDefaultProfile()) ||
    p.schemaVersion !== SCHEMA_VERSION ||
    ![
      p.embers,
      p.totalEmbersEarned,
      p.totalRuns,
      p.classicWins,
      p.descentWins,
      p.bloodMoonWins,
      p.classicStreak,
      p.classicBestStreak,
      p.endlessBestFloor,
      p.barehandedKillsLifetime,
      p.hpRestoredLifetime,
      p.roomsAvoidedLifetime,
    ].every(nonNegInt) ||
    !(p.endlessBestFloor === 0 || p.endlessBestFloor >= 5) ||
    ![p.classicBestOfficial, p.classicBestStrict, p.descentBestScore, p.endlessBestScore].every(
      (n) => n === null || Number.isInteger(n),
    ) ||
    !validHistory(p.recentRuns)
  )
    return false;
  const enchantments = SERVICES.filter((v) => v.id !== 'banish');
  for (const [ids, list] of [
    [p.achievements, ACHIEVEMENTS],
    [p.unlockedClasses, CLASSES],
    [p.masteryBadges, CLASSES],
    [p.completedChallenges, CHALLENGES],
    [p.unlockedCosmetics, COSMETICS],
    [p.discoveredRelics, RELICS],
    [p.defeatedBosses, BOSSES],
    [p.discoveredConsumables, CONSUMABLES],
    [p.discoveredEnchantments, enchantments],
  ] as const) {
    if (!unique(ids) || !ids.every((id) => list.some((v) => v.id === id))) return false;
  }
  const dailyClassicOk = Object.entries(p.dailyClassicResults).every(
    ([key, v]) =>
      !!v &&
      Number.isInteger(v.score) &&
      typeof v.seed === 'string' &&
      v.seed === key &&
      ['victory', 'defeat'].includes(v.outcome),
  );
  const dailyDescentOk = Object.entries(p.dailyDescentResults).every(
    ([key, v]) =>
      !!v &&
      Number.isInteger(v.score) &&
      typeof v.seed === 'string' &&
      v.seed === key &&
      CLASSES.some((c) => c.id === v.classId) &&
      Number.isInteger(v.floorReached) &&
      v.floorReached >= 1 &&
      v.floorReached <= 5 &&
      ['victory', 'defeat'].includes(v.outcome),
  );
  const highestStakeOk = Object.entries(p.highestStakeByClass).every(
    ([cls, stake]) => CLASSES.some((c) => c.id === cls) && STAKES.some((v) => v.id === stake),
  );
  const bestByClassOk = Object.entries(p.bestScoreByClass).every(
    ([cls, score]) => CLASSES.some((c) => c.id === cls) && Number.isInteger(score),
  );
  const bestByChallengeOk = Object.entries(p.bestScoreByChallenge).every(
    ([ch, score]) => CHALLENGES.some((c) => c.id === ch) && Number.isInteger(score),
  );
  return dailyClassicOk && dailyDescentOk && highestStakeOk && bestByClassOk && bestByChallengeOk;
}
function hasValidEnvelope(raw: string | null): SaveEnvelope<unknown> | null {
  if (!raw) return null;
  try {
    const e = JSON.parse(raw) as SaveEnvelope<unknown>;
    if (
      e.schemaVersion !== SCHEMA_VERSION ||
      e.rulesVersion !== RULES_VERSION ||
      e.contentVersion !== CONTENT_VERSION ||
      !Number.isFinite(Date.parse(e.savedAt)) ||
      e.checksum !== checksum(JSON.stringify(e.payload))
    )
      return null;
    return e;
  } catch {
    return null;
  }
}
export function upgradeV1HistoryPayload(payload: unknown): RunHistoryRecord[] | null {
  if (!Array.isArray(payload)) return null;
  const upgraded = payload.map((r) => {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return r;
    const rec = r as Record<string, unknown>;
    return {
      ...rec,
      challengeId: Object.hasOwn(rec, 'challengeId') ? rec.challengeId : null,
      isEndless: Object.hasOwn(rec, 'isEndless') ? rec.isEndless : false,
    };
  });
  return validHistory(upgraded) ? upgraded : null;
}
export function upgradeV1ProfilePayload(payload: unknown): MetaProfile | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const obj = payload as Record<string, unknown>;
  const legacyRuns = upgradeV1HistoryPayload(obj.recentRuns);
  if (!legacyRuns) return null;
  const derivedHighestStake: Partial<Record<string, string>> = {};
  const derivedBestByClass: Partial<Record<string, number>> = {};
  const derivedBestByChallenge: Partial<Record<string, number>> = {};
  for (const r of legacyRuns) {
    if (!isDescentMode(r.mode)) continue;
    if (r.outcome === 'victory' && !r.isEndless && r.classId) {
      const prev = derivedHighestStake[r.classId];
      if (!prev || stakeTier(r.stake) > stakeTier(prev as typeof r.stake)) {
        derivedHighestStake[r.classId] = r.stake;
      }
    }
    if (!r.isEndless && r.mode !== 'challenge' && r.classId) {
      const prev = derivedBestByClass[r.classId];
      derivedBestByClass[r.classId] = prev === undefined ? r.score : Math.max(prev, r.score);
    }
    if (r.mode === 'challenge' && r.challengeId && !r.isEndless) {
      const prev = derivedBestByChallenge[r.challengeId];
      derivedBestByChallenge[r.challengeId] = prev === undefined ? r.score : Math.max(prev, r.score);
    }
  }
  const upgraded = {
    ...obj,
    endlessBestFloor: Object.hasOwn(obj, 'endlessBestFloor') ? obj.endlessBestFloor : 0,
    endlessBestScore: Object.hasOwn(obj, 'endlessBestScore') ? obj.endlessBestScore : null,
    dailyDescentResults: Object.hasOwn(obj, 'dailyDescentResults') ? obj.dailyDescentResults : {},
    completedChallenges: Object.hasOwn(obj, 'completedChallenges') ? obj.completedChallenges : [],
    highestStakeByClass: Object.hasOwn(obj, 'highestStakeByClass')
      ? obj.highestStakeByClass
      : derivedHighestStake,
    bestScoreByClass: Object.hasOwn(obj, 'bestScoreByClass')
      ? obj.bestScoreByClass
      : derivedBestByClass,
    bestScoreByChallenge: Object.hasOwn(obj, 'bestScoreByChallenge')
      ? obj.bestScoreByChallenge
      : derivedBestByChallenge,
    recentRuns: legacyRuns,
  };
  return validProfile(upgraded) ? upgraded : null;
}
function upgradeCardMap(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const out: Record<string, unknown> = Object.create(null);
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const card = v as Record<string, unknown>;
      out[k] = { ...card, elite: Object.hasOwn(card, 'elite') ? card.elite : null };
    } else {
      out[k] = v;
    }
  }
  return out;
}
export function upgradeV1RunPayload(payload: unknown): RunState | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const obj = payload as Record<string, unknown>;
  const rawCounters = obj.floorCounters;
  const floorCounters =
    rawCounters && typeof rawCounters === 'object' && !Array.isArray(rawCounters)
      ? {
          ...(rawCounters as Record<string, unknown>),
          loadedDieUsed: Object.hasOwn(rawCounters, 'loadedDieUsed')
            ? (rawCounters as Record<string, unknown>).loadedDieUsed
            : false,
          alchemistSetGoldUsed: Object.hasOwn(rawCounters, 'alchemistSetGoldUsed')
            ? (rawCounters as Record<string, unknown>).alchemistSetGoldUsed
            : false,
          shadowSetGuardUsed: Object.hasOwn(rawCounters, 'shadowSetGuardUsed')
            ? (rawCounters as Record<string, unknown>).shadowSetGuardUsed
            : false,
          gamblerSetGoldUsed: Object.hasOwn(rawCounters, 'gamblerSetGoldUsed')
            ? (rawCounters as Record<string, unknown>).gamblerSetGoldUsed
            : 0,
          shrineVisited: Object.hasOwn(rawCounters, 'shrineVisited')
            ? (rawCounters as Record<string, unknown>).shrineVisited
            : false,
        }
      : rawCounters;
  const rawScout = obj.scout;
  const scout =
    rawScout && typeof rawScout === 'object' && !Array.isArray(rawScout)
      ? {
          ...(rawScout as Record<string, unknown>),
          cards: upgradeCardMap((rawScout as Record<string, unknown>).cards),
        }
      : rawScout;
  const upgraded = {
    ...obj,
    challengeId: Object.hasOwn(obj, 'challengeId') ? obj.challengeId : null,
    isEndless: Object.hasOwn(obj, 'isEndless') ? obj.isEndless : false,
    shrine: Object.hasOwn(obj, 'shrine') ? obj.shrine : null,
    floorCounters,
    cards: upgradeCardMap(obj.cards),
    scout,
  };
  return isValidRunState(upgraded) ? upgraded : null;
}
export function migrateV1Profile(raw: string | null): MetaProfile | null {
  const e = hasValidEnvelope(raw);
  return e ? upgradeV1ProfilePayload(e.payload) : null;
}
export function migrateV1History(raw: string | null): RunHistoryRecord[] | null {
  const e = hasValidEnvelope(raw);
  return e ? upgradeV1HistoryPayload(e.payload) : null;
}
export function migrateV1RunState(raw: string | null): RunState | null {
  const e = hasValidEnvelope(raw);
  return e ? upgradeV1RunPayload(e.payload) : null;
}
