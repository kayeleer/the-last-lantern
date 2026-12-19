import { floorDefinition } from '../../content';
import { has, hasSet, Tx } from '../internal';
import { isDescentMode, type CardInstance } from '../types';

export function resolvePotion(tx: Tx, c: CardInstance) {
  const s = tx.s,
    r = s.room!,
    f = s.floorCounters,
    p = s.player,
    hpBefore = p.hp;
  const first = !r.potionUsedInRoom;
  const dryWell = s.challengeId === 'dry-well';
  const usedSecondDraught = !dryWell && !first && has(s, 'second-draught') && !f.secondDraughtUsed;
  const wasted = dryWell || (!first && !usedSecondDraught);
  r.potionUsedInRoom = true;
  if (dryWell) tx.step('dry-well', 'rule', c.rank, 0);
  let effectiveHeal = 0,
    actualHeal = 0,
    overheal = 0;
  function adjust(id: string, n: number) {
    const before = effectiveHeal;
    effectiveHeal = Math.max(0, effectiveHeal + n);
    tx.step(id, 'heal', before, effectiveHeal);
  }
  if (!wasted) {
    adjust('printed-healing', c.rank);
    if (isDescentMode(s.mode)) {
      const bonus = floorDefinition(s.floor).potionBonus;
      if (bonus) adjust('brewing', bonus);
      if (p.classId === 'apothecary') adjust('apothecary', 1);
      if (has(s, 'distillers-coil')) adjust('distillers-coil', 1);
      if (hasSet(s, 'blood-alchemist', 3)) adjust('blood-alchemist-set-3', 1);
      if (c.enchantment === 'brew') adjust('brew', 3);
      if (first && s.activeBossId === 'leech-saint' && f.leechSaintUsed < 4) {
        f.leechSaintUsed++;
        if (c.enchantment !== 'cleanse') adjust('leech-saint', -2);
      }
      if (usedSecondDraught) {
        f.secondDraughtUsed = true;
        adjust('second-draught', -Math.ceil(effectiveHeal / 2));
      }
    }
    actualHeal = tx.heal(effectiveHeal, 'potion');
    overheal = effectiveHeal - actualHeal;
    if (overheal) tx.step('overheal', 'overheal', 0, overheal);
    if (isDescentMode(s.mode)) {
      const guardBefore = p.guard;
      if (first && overheal && p.keepsakeId === 'glass-reservoir')
        tx.guard(Math.min(2, overheal), 'glass-reservoir');
      if (overheal >= 2 && has(s, 'blood-chalice'))
        tx.guard(Math.min(3, Math.floor(overheal / 2)), 'blood-chalice');
      s.stats.overhealGuardGained += p.guard - guardBefore;
      if (overheal >= 3 && has(s, 'copper-flask') && f.copperFlaskUsed < 3) {
        f.copperFlaskUsed++;
        tx.gold(1, 'copper-flask');
      }
      if (overheal > 0 && hasSet(s, 'blood-alchemist', 2) && !f.alchemistSetGoldUsed) {
        f.alchemistSetGoldUsed = true;
        tx.gold(2, 'blood-alchemist-set-2');
      }
      if (c.enchantment === 'cleanse') tx.guard(2, 'cleanse');
      if (has(s, 'crimson-covenant') && effectiveHeal >= 5 && !r.crimsonCovenantUsed) {
        r.crimsonCovenantUsed = r.crimsonCovenantArmed = true;
        tx.step('crimson-covenant', 'rule', 0, 1);
      }
      if (c.enchantment === 'echo') {
        tx.step('echo', 'rule', f.pendingEchoHeal, f.pendingEchoHeal + 2);
        f.pendingEchoHeal += 2;
      }
    }
  }
  s.discardPile.push(c.id);
  tx.emit({
    type: 'POTION_RESOLVED',
    cardId: c.id,
    wasted,
    usedSecondDraught,
    effectiveHeal,
    actualHeal,
    overheal,
    hpBefore,
    hpAfter: p.hp,
  });
}
