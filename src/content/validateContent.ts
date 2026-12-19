import { FLOORS } from './cards';
import { BOSSES, BOSS_POOLS } from './bosses';
import { RELICS } from './relics';
import { CONSUMABLES } from './consumables';
import { CLASSES, KEEPSAKES } from './classes';
import { COSMETICS } from './cosmetics';
import { ACHIEVEMENTS } from './achievements';
import { SERVICES, CAMPFIRE_CHOICES } from './services';
import { TUTORIAL_DECK } from './tutorial';
import { CHALLENGES } from './challenges';
import { STAKES } from './stakes';
import { SET_BONUSES } from './sets';
import { ELITES } from './elites';
import { SHRINES } from './shrines';

export function validateContent(): string[] {
  const errors: string[] = [];
  function check(label: string, ids: string[], size: number) {
    if (size !== ids.length || new Set(ids).size !== size) errors.push(label + ' count or duplicate ID');
  }
  for (const [name, items, n] of [
    ['classes', CLASSES, 6],
    ['keepsakes', KEEPSAKES, 6],
    ['relics', RELICS, 24],
    ['bosses', BOSSES, 8],
    ['consumables', CONSUMABLES, 8],
    ['services', SERVICES, 10],
    ['campfire', CAMPFIRE_CHOICES, 3],
    ['cosmetics', COSMETICS, 34],
    ['achievements', ACHIEVEMENTS, 14],
    ['challenges', CHALLENGES, 4],
    ['stakes', STAKES, 5],
    ['set-bonuses', SET_BONUSES, 10],
    ['elites', ELITES, 3],
    ['shrines', SHRINES, 4],
  ] as const)
    check(
      name,
      items.map((i) => i.id),
      n,
    );
  for (const [rows, prices] of [
    [RELICS, [6, 7, 7, 8, 11, 6, 7, 8, 9, 12, 5, 7, 6, 9, 11, 5, 6, 7, 8, 11, 6, 7, 6, 12]],
    [SERVICES, [5, 6, 5, 4, 6, 7, 4, 6, 6, 10]],
    [CONSUMABLES, [3, 3, 4, 4, 2, 4, 5, 6]],
  ] as const)
    rows.forEach((item, i) => {
      if (item.price !== prices[i]) errors.push(item.id + ' price');
    });
  if (COSMETICS.reduce((sum, c) => sum + c.cost, 0) !== 1160) errors.push('Ember cost');
  for (const [f, n] of [
    [2, 4],
    [4, 8],
    [5, 5],
  ]) {
    const pool = BOSS_POOLS[f];
    check('pool ' + f, pool, n);
    if (
      pool.some((id) => !BOSSES.some((b) => b.id === id)) ||
      (f === 5 && pool.some((id) => ['gaoler', 'veiled-widow', 'toll-collector'].includes(id)))
    )
      errors.push('Boss pool ' + f);
  }
  FLOORS.forEach(({ cards }, i) => {
    check(
      'floor ' + (i + 1),
      cards.map((c) => c.identity),
      20 + i * 6,
    );
    const totals = ['monster', 'weapon', 'potion'].map((kind) =>
      cards.reduce((a, c) => a + (c.kind === kind ? c.rank : 0), 0),
    );
    const red = [24, 28, 36, 48, 54][i];
    if (totals.join() !== [[62, 96, 136, 162, 208][i], red, red].join())
      errors.push('Floor totals ' + (i + 1));
  });
  check('tutorial', TUTORIAL_DECK, 13);
  return errors;
}
