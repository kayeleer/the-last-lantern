import type { RelicArchetype, RelicId } from '../engine/types';

export interface RelicDefinition {
  id: RelicId;
  name: string;
  archetype: RelicArchetype;
  price: number;
  description: string;
  tooltip: string;
  excludeFromFinalShop: boolean;
}
const group =
  (archetype: RelicArchetype) =>
  (id: RelicId, name: string, price: number, description: string, tooltip: string): RelicDefinition => ({
    id,
    name,
    archetype,
    price,
    description,
    tooltip,
    excludeFromFinalShop: id === 'merchants-ring' || id === 'usurers-purse',
  });
const b = group('brawler'),
  s = group('chain-smith'),
  a = group('blood-alchemist'),
  t = group('shadow-scoundrel'),
  g = group('gilded-gambler');
export const RELICS = [
  b(
    'brass-knuckles',
    'Brass Knuckles',
    6,
    'Take 1 less damage barehanded.',
    'Stacks with Pugilist before guard. Damage cannot fall below zero.',
  ),
  b(
    'pit-fighters-belt',
    'Pit Fighter’s Belt',
    7,
    'Gain 1 or 2 guard after a barehanded kill.',
    'First surviving barehanded kill each room grants 1 guard, or 2 against printed rank 8 or higher.',
  ),
  b(
    'red-ledger',
    'Red Ledger',
    7,
    'Earn 2 gold for tough barehanded kills.',
    'Survive a barehanded kill of printed rank 6 or higher. Pays twice per floor.',
  ),
  b(
    'broken-tooth',
    'Broken Tooth',
    8,
    'Every third barehanded kill heals 3 HP.',
    'Counts surviving barehanded kills this floor. Cannot revive you.',
  ),
  b(
    'heart-of-the-ox',
    'Heart of the Ox',
    11,
    'Take 3 less damage barehanded at low HP.',
    'Checks for 8 HP or less before combat. Applies before guard.',
  ),
  s(
    'whetstone',
    'Whetstone',
    6,
    'Dungeon weapons gain 1 power.',
    'Excludes starting gear. Total power caps at 15.',
  ),
  s(
    'sword-knot',
    'Sword Knot',
    7,
    'Every third kill with a weapon grants 2 guard.',
    'Counts all armed kills on that weapon across rooms. Barehanded attacks do not reset it.',
  ),
  s(
    'forgemasters-tongs',
    'Forgemaster’s Tongs',
    8,
    'First Dungeon weapon kill sets a cap of at least 8.',
    'Each Dungeon weapon gets one chance. Preserving the cap takes priority and spends the chance.',
  ),
  s(
    'quicksilver-hilt',
    'Quicksilver Hilt',
    9,
    'Reach 2 ranks beyond the normal limit.',
    'Once per committed room. Spent only when the ordinary cap would forbid the attack.',
  ),
  s(
    'the-unbroken-edge',
    'The Unbroken Edge',
    12,
    'First clean armed kill preserves the cap.',
    'Once per weapon, including Fresh. Serrate can trigger together with this relic. Breaks take priority.',
  ),
  a(
    'distillers-coil',
    'Distiller’s Coil',
    5,
    'Dungeon potions heal 1 extra HP.',
    'Added before curse penalties and Second Draught.',
  ),
  a(
    'blood-chalice',
    'Blood Chalice',
    7,
    'Convert each 2 overheal into 1 guard.',
    'Up to 3 guard per eligible potion. Shares the same overheal with Glass Reservoir.',
  ),
  a(
    'copper-flask',
    'Copper Flask',
    6,
    'Earn 1 gold for 3 or more overheal.',
    'Applies to eligible potions up to three times per floor.',
  ),
  a(
    'second-draught',
    'Second Draught',
    9,
    'Drink one extra potion at half strength.',
    'Once per floor, the first otherwise wasted potion heals half its effective value, rounded down. Potion effects apply.',
  ),
  a(
    'crimson-covenant',
    'Crimson Covenant',
    11,
    'Strong potions prevent 4 damage in your next fight.',
    'Once per room, 5 or more effective healing before the HP cap protects your next combat this room.',
  ),
  t(
    'thiefs-lantern',
    'Thief’s Lantern',
    5,
    'See the next 2 draws.',
    'Continuously reveals up to two cards from the top of the draw pile.',
  ),
  t(
    'smoke-stained-cloak',
    'Smoke-Stained Cloak',
    6,
    'Gain 2 guard after Avoid.',
    'Triggers up to three times per floor, including extra Avoids.',
  ),
  t(
    'marked-coin',
    'Marked Coin',
    7,
    'Earn 2 gold for killing a carried monster.',
    'Defeat it in combat in the next committed room. Pays up to three times per floor.',
  ),
  t(
    'crooked-compass',
    'Crooked Compass',
    8,
    'Avoid twice in a row once per floor.',
    'A third Avoid is forbidden. Under the Gaoler, gain 3 entry guard instead.',
  ),
  t(
    'master-key',
    'Master Key',
    11,
    'Exchange a card after committing.',
    'Once per committed room, send a visible unresolved card to the bottom and take the top draw.',
  ),
  g(
    'merchants-ring',
    'Merchant’s Ring',
    6,
    'Save 2 gold on future relics.',
    'Relics cost at least 3 gold. The first reroll of each visit is free while equipped.',
  ),
  g(
    'golden-fang',
    'Golden Fang',
    7,
    'Earn 2 gold for a clean high-rank kill.',
    'First combat kill of printed rank 8 or higher with no HP loss each room.',
  ),
  g(
    'usurers-purse',
    'Usurer’s Purse',
    6,
    'Improve interest and gain guard while wealthy.',
    'Earn 1 per 4 gold, capped at 5, on floor completion. Enter with 2 extra guard at 12 gold or more.',
  ),
  g(
    'crown-of-avarice',
    'Crown of Avarice',
    12,
    'Prevent 2 damage while holding 15 gold.',
    'Once per committed room, when damage remains before guard. Checks gold before combat.',
  ),
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((c) => [c.id, c])) as Record<
  RelicId,
  RelicDefinition
>;
