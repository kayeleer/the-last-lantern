import type { ChallengeId } from '../engine/types';

export interface ChallengeDefinition {
  readonly id: ChallengeId;
  readonly name: string;
  readonly description: string;
  readonly shortRule: string;
  readonly scoreMultiplier: number;
  readonly bonusEmbers: number;
}

export const CHALLENGES: readonly ChallengeDefinition[] = [
  {
    id: 'dry-well',
    name: 'Dry Well',
    description: 'Heart cards restore 0 HP. Rely on weapons, guard, relics, and salves.',
    shortRule: 'No heart healing',
    scoreMultiplier: 1.3,
    bonusEmbers: 20,
  },
  {
    id: 'cursed-vault',
    name: 'Cursed Vault',
    description: 'Every floor (1–5) carries a distinct Boss Curse.',
    shortRule: 'Boss every floor',
    scoreMultiplier: 1.35,
    bonusEmbers: 20,
  },
  {
    id: 'glass-lantern',
    name: 'Glass Lantern',
    description: 'Start every floor at 12 max HP. All weapons gain +3 power.',
    shortRule: '12 Max HP · +3 Weapon',
    scoreMultiplier: 1.3,
    bonusEmbers: 20,
  },
  {
    id: 'iron-vow',
    name: 'Iron Vow',
    description: 'Rooms cannot be avoided. Weapons use strict (<) cap on every floor.',
    shortRule: 'No Avoid · Strict <',
    scoreMultiplier: 1.25,
    bonusEmbers: 20,
  },
];

export const CHALLENGE_BY_ID = Object.fromEntries(CHALLENGES.map((c) => [c.id, c])) as Record<
  ChallengeId,
  ChallengeDefinition
>;
