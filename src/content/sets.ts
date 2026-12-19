import type { RelicArchetype } from '../engine/types';

export interface SetBonusDefinition {
  readonly id: string;
  readonly archetype: RelicArchetype;
  readonly tier: 2 | 3;
  readonly name: string;
  readonly description: string;
}

export const SET_BONUSES: readonly SetBonusDefinition[] = [
  {
    id: 'brawler-set-2',
    archetype: 'brawler',
    tier: 2,
    name: 'Brawler (2)',
    description: 'Surviving barehanded kills of rank 6+ grant +1 guard.',
  },
  {
    id: 'brawler-set-3',
    archetype: 'brawler',
    tier: 3,
    name: 'Brawler (3)',
    description: 'Take 1 less barehanded damage before guard.',
  },
  {
    id: 'chain-smith-set-2',
    archetype: 'chain-smith',
    tier: 2,
    name: 'Chain-Smith (2)',
    description: 'Dungeon weapons gain +1 power (max 15).',
  },
  {
    id: 'chain-smith-set-3',
    archetype: 'chain-smith',
    tier: 3,
    name: 'Chain-Smith (3)',
    description: 'Every 3rd armed kill on a weapon restores 2 HP.',
  },
  {
    id: 'blood-alchemist-set-2',
    archetype: 'blood-alchemist',
    tier: 2,
    name: 'Blood Alchemist (2)',
    description: 'First overheal each floor earns +2 gold.',
  },
  {
    id: 'blood-alchemist-set-3',
    archetype: 'blood-alchemist',
    tier: 3,
    name: 'Blood Alchemist (3)',
    description: 'Eligible potions heal +1 extra HP.',
  },
  {
    id: 'shadow-scoundrel-set-2',
    archetype: 'shadow-scoundrel',
    tier: 2,
    name: 'Shadow Scoundrel (2)',
    description: 'First Avoid each floor grants +2 guard.',
  },
  {
    id: 'shadow-scoundrel-set-3',
    archetype: 'shadow-scoundrel',
    tier: 3,
    name: 'Shadow Scoundrel (3)',
    description: 'Reveal +1 extra card from the top of the draw pile.',
  },
  {
    id: 'gilded-gambler-set-2',
    archetype: 'gilded-gambler',
    tier: 2,
    name: 'Gilded Gambler (2)',
    description: 'Gain +1 free Merchant reroll per visit.',
  },
  {
    id: 'gilded-gambler-set-3',
    archetype: 'gilded-gambler',
    tier: 3,
    name: 'Gilded Gambler (3)',
    description: 'Clean kills earn +1 gold (up to 3 per floor).',
  },
];

export const SET_BONUSES_BY_ARCHETYPE = SET_BONUSES.reduce(
  (acc, item) => {
    (acc[item.archetype] ??= []).push(item);
    return acc;
  },
  {} as Record<RelicArchetype, SetBonusDefinition[]>,
);
