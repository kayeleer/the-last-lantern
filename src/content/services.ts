import type { CampfireChoiceId, CardKind, ServiceId } from '../engine/types';
const service = (
  id: ServiceId,
  name: string,
  price: number,
  eligibleTargetKind: CardKind,
  description: string,
) => ({ id, name, price, eligibleTargetKind, description });
export const SERVICES = [
  service('temper', 'Temper', 5, 'weapon', 'Add 2 power, up to 15.'),
  service(
    'serrate',
    'Serrate',
    6,
    'weapon',
    'Preserve the cap on the first armed kill. Also spends The Unbroken Edge on a clean kill.',
  ),
  service('ward', 'Ward', 5, 'weapon', 'Gain 3 guard when equipped.'),
  service('brew', 'Brew', 4, 'potion', 'Add 3 healing before curse penalties.'),
  service('cleanse', 'Cleanse', 6, 'potion', 'Ignore boss healing penalties and gain 2 guard when drunk.'),
  service('echo', 'Echo', 7, 'potion', 'Heal 2 HP on entering the next committed room this floor.'),
  service('gild', 'Gild', 4, 'monster', 'Earn 3 gold on a surviving combat kill.'),
  service('vampiric', 'Vampiric', 6, 'monster', 'Restore 3 HP after surviving combat.'),
  service('weaken', 'Weaken', 6, 'monster', 'Prevent 4 damage without changing printed rank.'),
  service(
    'banish',
    'Banish',
    10,
    'monster',
    'Remove this monster permanently. Costs 10 then 16 gold. Once per visit, twice per run.',
  ),
];
export const SERVICE_BY_ID = Object.fromEntries(SERVICES.map((c) => [c.id, c])) as Record<
  ServiceId,
  (typeof SERVICES)[number]
>;
export const CAMPFIRE_CHOICES: { id: CampfireChoiceId; name: string; description: string }[] = [
  { id: 'fortify', name: 'Fortify', description: 'Start the next floor with 4 extra guard.' },
  {
    id: 'sharpen',
    name: 'Sharpen',
    description: 'The first Dungeon weapon you equip next floor gains 3 power until replaced.',
  },
  {
    id: 'scout',
    name: 'Scout',
    description: 'Inspect the next 8 cards and optionally swap two before entering.',
  },
];
