import type { StakeId } from '../engine/types';

export interface StakeDefinition {
  readonly id: StakeId;
  readonly tier: number;
  readonly name: string;
  readonly shortRule: string;
  readonly description: string;
  readonly scoreMultiplier: number;
  readonly color: string;
}

export const STAKES: readonly StakeDefinition[] = [
  {
    id: 'torchlight',
    tier: 1,
    name: 'Torchlight',
    shortRule: 'Standard Descent',
    description: 'Baseline five-floor expedition with full class health and starting gold.',
    scoreMultiplier: 1.0,
    color: '#d4a359',
  },
  {
    id: 'blood-moon',
    tier: 2,
    name: 'Blood Moon',
    shortRule: '−2 entry HP',
    description: 'Start each floor with 2 less HP.',
    scoreMultiplier: 1.25,
    color: '#d9534f',
  },
  {
    id: 'hollow-purse',
    tier: 3,
    name: 'Hollow Purse',
    shortRule: '0 start gold · +1g reroll',
    description: 'Includes Blood Moon. Start with 0 base gold and paid Merchant rerolls cost +1g.',
    scoreMultiplier: 1.4,
    color: '#c98a3f',
  },
  {
    id: 'cursed-crypt',
    tier: 4,
    name: 'Cursed Crypt',
    shortRule: 'Boss on Floor 3',
    description: 'Includes Hollow Purse. Adds a fourth distinct Boss Curse on Floor 3.',
    scoreMultiplier: 1.55,
    color: '#9b6bc7',
  },
  {
    id: 'dying-flame',
    tier: 5,
    name: 'Dying Flame',
    shortRule: 'Max guard 8 · +1 F4+ dmg',
    description: 'Includes Cursed Crypt. Guard caps at 8 and Floor 4+ combats deal +1 damage.',
    scoreMultiplier: 1.75,
    color: '#f28b30',
  },
];

export const STAKE_BY_ID = Object.fromEntries(STAKES.map((s) => [s.id, s])) as Record<
  StakeId,
  StakeDefinition
>;

export const stakeTier = (id: StakeId): number => STAKE_BY_ID[id].tier;
export const stakeAtLeast = (current: StakeId, min: StakeId): boolean =>
  stakeTier(current) >= stakeTier(min);
export const maxGuardForStake = (id: StakeId): number => (id === 'dying-flame' ? 8 : 10);
