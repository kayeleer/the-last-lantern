import type { ConsumableId } from '../engine/types';
const item = (
  id: ConsumableId,
  name: string,
  price: number,
  description: string,
  requiresTarget = false,
) => ({ id, name, price, description, requiresTarget });
export const CONSUMABLES = [
  item('stone-skin', 'Stone Skin', 3, 'Gain 5 guard, up to 10.'),
  item('healing-salve', 'Healing Salve', 3, 'Restore 4 HP without using the room potion allowance.'),
  item(
    'reforge-scroll',
    'Reforge Scroll',
    4,
    'Reset the equipped weapon to Fresh. Keep its trophies and counters.',
  ),
  item(
    'smoke-bomb',
    'Smoke Bomb',
    4,
    'Avoid a second consecutive time before committing. Cannot bypass the Gaoler or a terminal room.',
  ),
  item('oracles-eye', 'Oracle’s Eye', 2, 'Reveal concealed cards and the top 5 draws for this room.'),
  item(
    'transposition',
    'Transposition',
    4,
    'Send one visible card to the bottom and take the top draw.',
    true,
  ),
  item(
    'execution-seal',
    'Execution Seal',
    5,
    'Resolve a visible monster of rank 8 or less without combat or combat rewards.',
    true,
  ),
  item(
    'phoenix-ash',
    'Phoenix Ash',
    6,
    'Survive the next lethal hit this floor at 1 HP. Only one may be armed at a time.',
  ),
];
export const CONSUMABLE_BY_ID = Object.fromEntries(CONSUMABLES.map((c) => [c.id, c])) as Record<
  ConsumableId,
  (typeof CONSUMABLES)[number]
>;
