import type { ShrineId, ShrineOptionId } from '../engine/types';

export interface ShrineOptionDefinition {
  readonly id: ShrineOptionId;
  readonly label: string;
  readonly cost: string;
  readonly reward: string;
}

export interface ShrineDefinition {
  readonly id: ShrineId;
  readonly name: string;
  readonly subtitle: string;
  readonly options: readonly [ShrineOptionDefinition, ShrineOptionDefinition, ShrineOptionDefinition];
}

export const SHRINES: readonly ShrineDefinition[] = [
  {
    id: 'blood-altar',
    name: 'Blood Altar',
    subtitle: 'Crimson stone hums softly between the rooms.',
    options: [
      { id: 'offer-a', label: 'Tithe of Vitality', cost: 'Lose 4 HP', reward: 'Gain 6 gold' },
      { id: 'offer-b', label: 'Temper in Blood', cost: 'Lose 3 HP', reward: 'Reset weapon cap to Fresh' },
      { id: 'leave', label: 'Walk Away', cost: 'Free', reward: 'Keep your health' },
    ],
  },
  {
    id: 'wayfarer-anvil',
    name: 'Wayfarer’s Anvil',
    subtitle: 'A cold forge rests in a quiet alcove.',
    options: [
      { id: 'offer-a', label: 'Re-edge Blade', cost: 'Pay 3 gold', reward: 'Reset weapon cap to Fresh' },
      { id: 'offer-b', label: 'Rivet Shield', cost: 'Pay 4 gold', reward: 'Gain 4 guard' },
      { id: 'leave', label: 'Pass By', cost: 'Free', reward: 'Save your gold' },
    ],
  },
  {
    id: 'mender-fountain',
    name: 'Mender’s Fountain',
    subtitle: 'Clear water shimmers in the lantern glow.',
    options: [
      { id: 'offer-a', label: 'Drink Deeply', cost: 'Pay 4 gold', reward: 'Restore 5 HP' },
      { id: 'offer-b', label: 'Fill a Vial', cost: 'Pay 3 gold', reward: 'Add a random belt item' },
      { id: 'leave', label: 'Leave Undisturbed', cost: 'Free', reward: 'Continue onward' },
    ],
  },
  {
    id: 'whispering-obelisk',
    name: 'Whispering Obelisk',
    subtitle: 'Etched runes trade foresight for sacrifice.',
    options: [
      { id: 'offer-a', label: 'Accept a Charm', cost: 'Lose 3 HP', reward: 'Add a random belt item' },
      { id: 'offer-b', label: 'Reveal the Path', cost: 'Pay 5 gold', reward: 'Reveal 5 draws & gain 2 guard' },
      { id: 'leave', label: 'Ignore the Voice', cost: 'Free', reward: 'Continue onward' },
    ],
  },
];

export const SHRINE_BY_ID = Object.fromEntries(SHRINES.map((s) => [s.id, s])) as Record<
  ShrineId,
  ShrineDefinition
>;
