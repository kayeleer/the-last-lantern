import type { ClassId, KeepsakeId, Rank } from '../engine/types';

export interface ClassDefinition {
  id: ClassId;
  name: string;
  entryHp: number;
  weaponName: string | null;
  weaponPower: Rank | null;
  description: string;
  keepsakeId: KeepsakeId;
  keepsakeName: string;
  keepsakeDescription: string;
  unlockRequirement: string;
  unlockedByDefault: boolean;
}
export const CLASSES: ClassDefinition[] = [
  {
    id: 'warden',
    name: 'Warden',
    entryHp: 20,
    weaponName: 'Training Sword',
    weaponPower: 4,
    description: 'Start each floor at full health.',
    keepsakeId: 'iron-buckle',
    keepsakeName: 'Iron Buckle',
    keepsakeDescription: 'Gain 2 guard on floor entry.',
    unlockRequirement: 'Available from the start.',
    unlockedByDefault: true,
  },
  {
    id: 'pugilist',
    name: 'Pugilist',
    entryHp: 18,
    weaponName: null,
    weaponPower: null,
    description: 'Take 1 less barehanded damage, down to zero.',
    keepsakeId: 'wrapped-knuckles',
    keepsakeName: 'Wrapped Knuckles',
    keepsakeDescription: 'Gain 2 guard every third surviving barehanded kill this floor.',
    unlockRequirement: 'Defeat 8 monsters barehanded across runs.',
    unlockedByDefault: false,
  },
  {
    id: 'apothecary',
    name: 'Apothecary',
    entryHp: 16,
    weaponName: 'Scalpel',
    weaponPower: 3,
    description: 'Dungeon potions heal 1 extra HP.',
    keepsakeId: 'glass-reservoir',
    keepsakeName: 'Glass Reservoir',
    keepsakeDescription: 'The first potion in each room converts up to 2 overheal into guard.',
    unlockRequirement: 'Restore 40 HP across runs.',
    unlockedByDefault: false,
  },
  {
    id: 'cutpurse',
    name: 'Cutpurse',
    entryHp: 18,
    weaponName: 'Dagger',
    weaponPower: 3,
    description: 'Earn 3 gold and 2 guard on your first Avoid each floor.',
    keepsakeId: 'skeleton-key',
    keepsakeName: 'Skeleton Key',
    keepsakeDescription: 'Once per floor, exchange a visible card before committing.',
    unlockRequirement: 'Avoid 5 rooms across runs.',
    unlockedByDefault: false,
  },
  {
    id: 'hexblade',
    name: 'Hexblade',
    entryHp: 17,
    weaponName: 'Runed Blade',
    weaponPower: 4,
    description: 'Start each floor with a Serrated starter blade.',
    keepsakeId: 'runic-chisel',
    keepsakeName: 'Runic Chisel',
    keepsakeDescription: 'Merchant enchantments and Banish cost 2 less gold (min 2g).',
    unlockRequirement: 'Discover 2 deck enchantments across runs.',
    unlockedByDefault: false,
  },
  {
    id: 'gambler',
    name: 'Gambler',
    entryHp: 18,
    weaponName: 'Weighted Coinblade',
    weaponPower: 3,
    description: 'Start each run with +5 extra gold.',
    keepsakeId: 'loaded-die',
    keepsakeName: 'Loaded Die',
    keepsakeDescription: 'Once per floor before committing, reroll the room without using Avoid.',
    unlockRequirement: 'Hold 25 gold in one run or win Descent.',
    unlockedByDefault: false,
  },
];
export const CLASS_BY_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c])) as Record<
  ClassId,
  ClassDefinition
>;
export const KEEPSAKES = CLASSES.map((c) => ({
  id: c.keepsakeId,
  name: c.keepsakeName,
  description: c.keepsakeDescription,
  classId: c.id,
}));
