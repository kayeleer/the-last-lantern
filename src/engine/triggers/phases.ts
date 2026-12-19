export const COMBAT_PHASES = [
  'validate',
  'snapshot',
  'eligibility',
  'base-damage',
  'boss-additions',
  'prevention',
  'guard',
  'hp',
  'phoenix-ash',
  'weapon-update',
  'defeat',
  'healing',
  'guard-rewards',
  'gold-and-score',
  'advance',
] as const;
export const ROOM_PHASES = ['deal', 'inspect', 'avoid', 'commit', 'entry', 'resolve', 'complete'] as const;
