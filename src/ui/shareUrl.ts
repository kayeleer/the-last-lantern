import { CHALLENGE_BY_ID, CLASS_BY_ID, STAKE_BY_ID } from '../content';
import {
  isDescentMode,
  normalizeSeed,
  type ChallengeId,
  type ClassId,
  type GameMode,
  type RunConfig,
  type StakeId,
} from '../engine';

const SHAREABLE_MODES: readonly GameMode[] = ['classic', 'classic-strict', 'descent', 'challenge'];

export function buildChallengeUrl(opts: {
  mode: GameMode;
  seed: string;
  classId?: ClassId | null;
  stake?: StakeId;
  challengeId?: ChallengeId | null;
}): string {
  const base =
    typeof window !== 'undefined'
      ? window.location.origin + window.location.pathname
      : 'https://kayeleer.github.io/the-last-lantern/';
  const mode: GameMode =
    opts.mode === 'daily-classic' ? 'classic' : opts.mode === 'daily-descent' ? 'descent' : opts.mode;
  const params = new URLSearchParams();
  params.set('mode', mode);
  params.set('seed', normalizeSeed(opts.seed));
  if (isDescentMode(mode)) {
    if (opts.classId && Object.hasOwn(CLASS_BY_ID, opts.classId)) params.set('class', opts.classId);
    if (mode === 'challenge' && opts.challengeId && Object.hasOwn(CHALLENGE_BY_ID, opts.challengeId)) {
      params.set('challenge', opts.challengeId);
    } else if (opts.stake && Object.hasOwn(STAKE_BY_ID, opts.stake)) {
      params.set('stake', opts.stake);
    }
  }
  return base + '?' + params.toString();
}

export function parseChallengeUrl(search: string): RunConfig | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const rawMode = params.get('mode');
  const rawSeed = params.get('seed');
  if (!rawMode || !rawSeed) return null;
  if (!SHAREABLE_MODES.includes(rawMode as GameMode)) return null;
  const trimmed = rawSeed.trim();
  if (!trimmed || trimmed.length > 80 || !/[A-Za-z0-9]/.test(trimmed)) return null;
  const seed = normalizeSeed(trimmed);
  if (!seed) return null;
  const mode = rawMode as GameMode;
  if (!isDescentMode(mode)) return { mode, seed };

  const rawClass = params.get('class');
  const classId: ClassId =
    rawClass && Object.hasOwn(CLASS_BY_ID, rawClass) ? (rawClass as ClassId) : 'warden';
  if (mode === 'challenge') {
    const rawChallenge = params.get('challenge');
    if (!rawChallenge || !Object.hasOwn(CHALLENGE_BY_ID, rawChallenge)) return null;
    return {
      mode,
      seed,
      classId,
      challengeId: rawChallenge as ChallengeId,
      stake: 'torchlight',
    };
  }
  const rawStake = params.get('stake');
  const stake: StakeId =
    rawStake && Object.hasOwn(STAKE_BY_ID, rawStake) ? (rawStake as StakeId) : 'torchlight';
  return { mode, seed, classId, stake };
}
