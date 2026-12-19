import type { BossId } from '../engine/types';

const boss = (
  id: BossId,
  name: string,
  description: string,
  example: string,
  duration: string,
  counterplay: string,
  relicConflict: string,
) => ({ id, name, description, example, duration, counterplay, relicConflict });
export const BOSSES = [
  boss(
    'gaoler',
    'The Gaoler',
    'You cannot Avoid.',
    'Even a room of 4 monsters must be played.',
    'Entire floor',
    'Scout ahead or exchange dangerous cards.',
    'Crooked Compass gives 3 entry guard. Smoke Bomb and Smoke-Stained Cloak cannot trigger.',
  ),
  boss(
    'veiled-widow',
    'The Veiled Widow',
    'The rightmost new card stays hidden until one card resolves.',
    'A fresh room shows 3 faces and 1 back.',
    'Each nonterminal room',
    'Resolve a safe card first or use Oracle’s Eye.',
    'Exchange effects can only target visible cards.',
  ),
  boss(
    'rust-king',
    'The Rust King',
    'Armed attacks require strictly lower ranks.',
    'Cap 9 permits up to 8.',
    'Entire floor',
    'Use fresh weapons for equal ranks.',
    'Quicksilver Hilt extends cap 9 to a maximum target of 10.',
  ),
  boss(
    'leech-saint',
    'The Leech Saint',
    'Ordinary potions heal 2 less, down to zero.',
    'A potion worth 5 heals 3.',
    'First 4 ordinary potions',
    'Use Cleanse or Brew to protect your healing.',
    'Second Draught does not spend a curse charge. Lower healing can prevent Crimson Covenant.',
  ),
  boss(
    'twin-executioners',
    'The Twin Executioners',
    'High-rank fights deal 3 extra damage.',
    'Against a 10 with power 7, take 6 before guard.',
    'First 2 combats at printed rank 10 or higher',
    'Save guard for the largest monsters.',
    'Weapon power cannot absorb the extra damage. Covenant can.',
  ),
  boss(
    'toll-collector',
    'The Toll Collector',
    'Lose up to 2 gold before room rewards.',
    'With 3 gold, pay 2 then gain 1 for a total of 2.',
    'First 4 completed rooms',
    'Spend spare gold before entering.',
    'The toll can put you below the Crown of Avarice threshold.',
  ),
  boss(
    'mourning-bell',
    'The Mourning Bell',
    'The first combat in every third committed room deals 4 extra damage.',
    'Rooms 3, 6 and 9 ring even after Avoids.',
    'Every third committed room',
    'Carry guard into a ringing room or clear it without combat.',
    'Avoid cannot skip a toll. Banish can change which terminal rooms ring.',
  ),
  boss(
    'hollow-king',
    'The Hollow King',
    'An armed kill of printed rank 5 or less breaks your weapon.',
    'Killing a 4 breaks even a fresh sword.',
    'First qualifying armed kill each room',
    'Fight small monsters barehanded or replace the blade immediately.',
    'Break overrides Serrate, The Unbroken Edge and Forgemaster’s Tongs.',
  ),
];
export const BOSS_BY_ID = Object.fromEntries(BOSSES.map((b) => [b.id, b])) as Record<
  BossId,
  (typeof BOSSES)[number]
>;
export const BOSS_POOLS: Record<number, BossId[]> = {
  2: ['gaoler', 'veiled-widow', 'toll-collector', 'leech-saint'],
  4: BOSSES.map((b) => b.id),
  5: ['rust-king', 'leech-saint', 'twin-executioners', 'mourning-bell', 'hollow-king'],
};
