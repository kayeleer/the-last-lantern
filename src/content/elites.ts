import type { EliteAffix } from '../engine/types';

export interface EliteDefinition {
  readonly id: EliteAffix;
  readonly name: string;
  readonly shortTag: string;
  readonly combatRule: string;
  readonly bountyRule: string;
}

export const ELITES: readonly EliteDefinition[] = [
  {
    id: 'armored',
    name: 'Armored',
    shortTag: 'ARMORED',
    combatRule: 'Armed attacks deal +2 incoming damage.',
    bountyRule: '+3 guard · +100 score',
  },
  {
    id: 'hoarder',
    name: 'Hoarder',
    shortTag: 'HOARDER',
    combatRule: 'Deals +1 incoming damage in combat.',
    bountyRule: '+4 gold · +100 score',
  },
  {
    id: 'frenzied',
    name: 'Frenzied',
    shortTag: 'FRENZIED',
    combatRule: 'Deals +2 incoming damage in combat.',
    bountyRule: '+3 HP · +150 score · Free consumable if belt open',
  },
];

export const ELITE_BY_ID = Object.fromEntries(ELITES.map((e) => [e.id, e])) as Record<
  EliteAffix,
  EliteDefinition
>;
