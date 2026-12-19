import type { VocabularyPack } from './types';

export const serif = 'Georgia, "Palatino Linotype", Palatino, ui-serif, serif';
export const sans = 'Bahnschrift, "Segoe UI", system-ui, sans-serif';
export const mono = '"Cascadia Mono", Consolas, ui-monospace, monospace';

function ranks(names: string, count: number) {
  const entries = names.split('|');
  if (entries.length !== count) throw new Error('Incomplete theme vocabulary');
  return Object.fromEntries(entries.map((name, index) => [index + 2, name]));
}

export function vocabulary(
  [monster, weapon, potion, relic, consumable, room, floor, avoid, armed, barehanded, guard, gold, merchant, campfire]:
    [string,string,string,string,string,string,string,string,string,string,string,string,string,string],
  clubs: string, spades: string, weapons: string, potions: string,
): VocabularyPack {
  return { monster, weapon, potion, relic, consumable, room, floor, avoid, armed, barehanded,
    guard, gold, merchant, campfire, monsterNamesClubs: ranks(clubs, 13),
    monsterNamesSpades: ranks(spades, 13), weaponNames: ranks(weapons, 9), potionNames: ranks(potions, 9) };
}
