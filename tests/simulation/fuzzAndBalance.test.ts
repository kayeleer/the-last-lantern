import { expect, test } from 'vitest';
import { CLASSES, RELIC_BY_ID } from '../../src/content';
import {
  assertRunInvariants,
  computeCardPreview,
  createRun,
  effectiveWeaponPower,
  getLegalActions,
  mulberry32,
  reduceGame,
  type RunState,
  type GameAction,
} from '../../src/engine';
const choose = <T>(a: readonly T[], rand: () => number) => a[Math.floor(rand() * a.length)];
function step(s: RunState, a: GameAction, verify: boolean) {
  if (!a) throw Error('Softlock ' + s.seed + ' #' + s.revision);
  const r = reduceGame(s, a);
  if (!r.accepted) throw Error('Rejected generated action ' + a.type + ' ' + r.reason);
  if (verify) {
    const p = computeCardPreview(s, a),
      n = r.state;
    if (
      !p.legal ||
      p.hpAfter !== n.player.hp ||
      p.guardAfter !== n.player.guard ||
      p.goldDelta !== n.player.gold - s.player.gold ||
      p.capAfter !== (n.player.weapon?.cap ?? null) ||
      p.scoreDelta !== n.score - s.score ||
      p.lethal !== (n.outcome === 'defeat')
    )
      throw Error('Preview mismatch ' + s.seed + ' #' + s.revision);
  }
  return r.state;
}
test('100,000 legal transitions preserve invariants, progression and sampled preview parity', () => {
  const rand = mulberry32(372021);
  let steps = 0,
    runs = 0,
    classic = 0,
    descent = 0;
  const types = new Set<string>();
  while (steps < 100000) {
    const mode = choose(
      ['classic', 'classic-strict', 'daily-classic', 'descent', 'descent', 'descent'] as const,
      rand,
    );
    let s = createRun({
      mode,
      seed: 'fuzz-' + runs++,
      stake: choose(
        ['torchlight', 'blood-moon', 'hollow-purse', 'cursed-crypt', 'dying-flame'] as const,
        rand,
      ),
      classId: choose(CLASSES, rand).id,
    });
    assertRunInvariants(s);
    while (!s.outcome && steps < 100000) {
      if (s.actionCount >= 500) throw Error('Possible cycle ' + s.seed);
      const actions = getLegalActions(s);
      let action = choose(actions, rand);
      if (s.shop && !s.scout && rand() < 0.65)
        action = choose(
          actions.filter((a) => a.type !== 'SHOP_APPLY_SERVICE'),
          rand,
        );
      if (!action) throw Error('No action ' + s.seed);
      types.add(action.type);
      s = step(s, action, steps % 29 === 0);
      assertRunInvariants(s);
      steps++;
      if (mode === 'descent') descent++;
      else classic++;
    }
  }
  expect(steps).toBe(100000);
  expect(types.size).toBe(18);
  console.log(
    'Fuzz',
    steps,
    'steps,',
    runs,
    'runs,',
    classic,
    'Classic,',
    descent,
    'Descent,',
    types.size,
    'action types',
  );
}, 240000);

type Policy = 'random' | 'greedy' | 'resource-aware' | 'planner';

function evalLeaf(s: RunState, carriedIdFromVisibleRoom: string | null): number {
  if (s.outcome === 'defeat') return -10000;
  if (s.outcome === 'victory') return 10000;
  const w = s.player.weapon;
  const cap = w ? (w.cap ?? 14) : 0;
  const power = w ? effectiveWeaponPower(s) : 0;
  let score = s.player.hp * 3.2 - Math.max(0, 12 - s.player.hp) * 1.4 + s.player.guard * 2.5 + s.player.gold * 0.65;
  if (w) {
    score += power * (cap / 14) * 3.4 + (w.cap === null ? power * 0.9 : 0);
  }
  for (const slot of s.belt) {
    if (slot) score += slot.definitionId === 'phoenix-ash' ? 11 : 7;
  }
  if (s.floorCounters.phoenixAshArmed) score += 10;
  if (carriedIdFromVisibleRoom) {
    const carried = s.cards[carriedIdFromVisibleRoom];
    if (carried) {
      if (carried.kind === 'potion') score += Math.min(carried.rank, 10) * 1.6;
      else if (carried.kind === 'weapon') score += carried.rank * (!w || cap <= 6 ? 1.1 : 0.4);
      else if (carried.kind === 'monster')
        score -= carried.rank * (w && power >= carried.rank && carried.rank <= cap ? 0.2 : 0.7);
    }
  }
  if (s.phase === 'shop') score += 80;
  return score;
}

function searchVisibleRoom(
  s: RunState,
  depth: number,
  initialRoomIdx: number,
  visibleInitialIds: Set<string>,
): { score: number; hp: number; action: GameAction } | null {
  if (s.outcome || s.phase !== 'playing' || !s.room || s.room.presentedRoomIndex !== initialRoomIdx) {
    const carried =
      s.room?.carriedCardId && visibleInitialIds.has(s.room.carriedCardId) ? s.room.carriedCardId : null;
    return { score: evalLeaf(s, carried), hp: s.player.hp, action: undefined as unknown as GameAction };
  }
  if (depth === 0) return { score: evalLeaf(s, null), hp: s.player.hp, action: undefined as unknown as GameAction };
  const legal = getLegalActions(s).filter((a) => {
    if (
      a.type === 'AVOID_ROOM' ||
      a.type === 'USE_KEEPSAKE_EXCHANGE' ||
      a.type === 'USE_KEEPSAKE_REROLL_ROOM' ||
      a.type === 'USE_MASTER_KEY'
    )
      return false;
    if (a.type === 'USE_CONSUMABLE') {
      const def = s.belt[a.slot]?.definitionId;
      if (def === 'phoenix-ash') return s.player.hp <= 14;
      if (def === 'stone-skin' || def === 'healing-salve' || def === 'execution-seal')
        return s.player.hp <= 11;
      return false;
    }
    return true;
  });
  if (!legal.length) return { score: evalLeaf(s, null), hp: s.player.hp, action: undefined as unknown as GameAction };
  let bestScore = -Infinity;
  let bestHp = s.player.hp;
  let bestAction = legal[0];
  for (const a of legal) {
    const next = reduceGame(s, a).state;
    const isEndingCard =
      next.outcome ||
      next.phase !== 'playing' ||
      !next.room ||
      next.room.presentedRoomIndex !== initialRoomIdx;
    const carried =
      isEndingCard && next.room?.carriedCardId && visibleInitialIds.has(next.room.carriedCardId)
        ? next.room.carriedCardId
        : null;
    const child = isEndingCard
      ? { score: evalLeaf(next, carried), hp: next.player.hp }
      : (searchVisibleRoom(next, depth - 1, initialRoomIdx, visibleInitialIds) ?? {
          score: evalLeaf(next, null),
          hp: next.player.hp,
        });
    if (child.score > bestScore) {
      bestScore = child.score;
      bestHp = child.hp;
      bestAction = a;
    }
  }
  return { score: bestScore, hp: bestHp, action: bestAction };
}

function policyAction(s: RunState, policy: Policy, rand: () => number) {
  const actions = getLegalActions(s);
  if (policy === 'random') return choose(actions, rand);
  if (s.phase === 'shrine') {
    const pick =
      actions.find((a) => a.type === 'CHOOSE_SHRINE' && a.option === 'offer-a') ??
      actions.find((a) => a.type === 'CHOOSE_SHRINE' && a.option === 'offer-b') ??
      actions.find((a) => a.type === 'CHOOSE_SHRINE' && a.option === 'leave')!;
    return pick;
  }
  if (s.phase === 'shop') {
    const buys = actions.filter((a) => a.type === 'SHOP_BUY_RELIC');
    if (buys.length) {
      const preferences = [
        'whetstone',
        'the-unbroken-edge',
        'crimson-covenant',
        'blood-chalice',
        'sword-knot',
        'forgemasters-tongs',
        'distillers-coil',
        'crown-of-avarice',
        'quicksilver-hilt',
        'brass-knuckles',
        'broken-tooth',
        'pit-fighters-belt',
        'second-draught',
        'heart-of-the-ox',
      ];
      const rank = (id: string) =>
        preferences.indexOf(RELIC_BY_ID[s.shop!.relicOffers.find((o) => o.id === id)!.definitionId].id);
      const good = buys.filter((b) => rank(b.offerId) >= 0).sort((a, b) => rank(a.offerId) - rank(b.offerId));
      if (good.length) return good[0];
      if (policy === 'greedy') return buys[0];
    }
    if (policy === 'resource-aware' || policy === 'planner') {
      const service = actions.find(
        (a) =>
          a.type === 'SHOP_APPLY_SERVICE' &&
          a.serviceId === 'ward' &&
          !s.persistentEnchantments[a.targetIdentity],
      );
      if (service) return service;
      const temper =
        policy === 'planner'
          ? actions.find(
              (a) =>
                a.type === 'SHOP_APPLY_SERVICE' &&
                a.serviceId === 'temper' &&
                !s.persistentEnchantments[a.targetIdentity],
            )
          : undefined;
      if (temper) return temper;
      const item = actions.find(
        (a) =>
          a.type === 'SHOP_BUY_CONSUMABLE' &&
          a.replaceSlot === undefined &&
          ['healing-salve', 'stone-skin', 'phoenix-ash', 'execution-seal'].includes(
            s.shop!.consumableOffers.find((o) => o.id === a.offerId)!.definitionId,
          ),
      );
      if (item) return item;
    }
    return (
      actions.find((a) => a.type === 'CHOOSE_CAMPFIRE' && a.choice === 'fortify') ??
      actions.find((a) => a.type === 'ADVANCE_FLOOR')!
    );
  }
  if (policy === 'planner' && s.room) {
    const visibleInitialIds = new Set(
      s.room.cardIds.filter((id) => id !== s.room!.concealedCardId),
    );
    const searchDepth = Math.min(4, s.room.requiredResolutions - s.room.resolvedInRoom + 1);
    const plan = searchVisibleRoom(s, searchDepth, s.room.presentedRoomIndex, visibleInitialIds);
    const hasStrongWeaponUpgrade = s.room.cardIds.some((id) => {
      if (id === s.room!.concealedCardId) return false;
      const c = s.cards[id];
      return (
        c.kind === 'weapon' &&
        (!s.player.weapon || c.rank > s.player.weapon.basePower + 1 || (s.player.weapon.cap ?? 14) <= 5)
      );
    });
    const hasUsefulPotion =
      s.player.hp <= 15 &&
      s.room.cardIds.some((id) => id !== s.room!.concealedCardId && s.cards[id].kind === 'potion');
    const hpDrop = plan ? s.player.hp - plan.hp : 0;
    const roomBad = !!plan && (plan.score <= -5000 || hpDrop >= 7);
    const isCutpurseFirstAvoid =
      s.player.classId === 'cutpurse' && !s.floorCounters.cutpurseAvoidBonusUsed;
    const avoid = actions.find((a) => a.type === 'AVOID_ROOM');
    if (
      avoid &&
      plan &&
      (plan.score <= -5000 ||
        (!hasStrongWeaponUpgrade &&
          !hasUsefulPotion &&
          hpDrop >= (isCutpurseFirstAvoid ? 4 : 7)))
    ) {
      return avoid;
    }
    if (roomBad || hpDrop >= 5) {
      const exchange = actions.filter((a) => a.type === 'USE_KEEPSAKE_EXCHANGE');
      const worst = exchange
        .map((a) => ({ a, c: s.cards[a.cardId] }))
        .filter((x) => x.c.kind === 'monster')
        .sort((x, y) => y.c.rank - x.c.rank)[0];
      if (worst) return worst.a;
    }
    if (plan?.action) return plan.action;
  }
  let best = -Infinity,
    chosen = actions[0];
  const aware = policy === 'resource-aware',
    hp = s.player.hp;
  const monsters = s.room!.cardIds.filter(
    (id) => id !== s.room!.concealedCardId && s.cards[id].kind === 'monster',
  );
  for (const a of actions) {
    if (
      a.type === 'USE_MASTER_KEY' ||
      a.type === 'USE_KEEPSAKE_EXCHANGE' ||
      a.type === 'USE_KEEPSAKE_REROLL_ROOM' ||
      (a.type === 'USE_CONSUMABLE' &&
        !['stone-skin', 'healing-salve', 'phoenix-ash', 'execution-seal'].includes(
          s.belt[a.slot]!.definitionId,
        ))
    )
      continue;
    const p = computeCardPreview(s, a);
    const rank = 'cardId' in a ? s.cards[a.cardId].rank : 0;
    let value = p.hpDelta + p.guardDelta * 0.85 - (p.lethal ? 1000 : 0);
    if (a.type === 'RESOLVE_MONSTER') {
      value += rank * (aware ? 0.33 : 0.04);
      if (
        aware &&
        a.method === 'armed' &&
        monsters.some((id) => s.cards[id].rank > rank && s.cards[id].rank <= (p.capBefore ?? 14))
      )
        value -= 4;
      if (aware && a.method === 'barehanded' && rank <= 4) value += 2;
    } else if (a.type === 'USE_POTION') {
      value -= p.overheal * (aware ? 1.1 : 0.2) + (p.effectiveHeal === 0 ? 6 : 0);
    } else if (a.type === 'EQUIP_WEAPON') {
      value += (p.weaponPowerEffective ?? 0) * 0.6;
      if (aware && s.player.weapon && monsters.some((id) => s.cards[id].rank <= (p.capBefore ?? 14)))
        value -= s.player.weapon.basePower * 0.9;
    } else if (a.type === 'AVOID_ROOM') value = aware && monsters.length >= 3 ? -1 : -100;
    else if (a.type === 'USE_CONSUMABLE')
      value +=
        s.belt[a.slot]?.definitionId === 'phoenix-ash'
          ? 10
          : s.belt[a.slot]?.definitionId === 'execution-seal'
            ? s.cards[a.targetCardId!].rank - 5
            : hp < 10
              ? 4
              : -8;
    if (value > best) {
      best = value;
      chosen = a;
    }
  }
  return chosen;
}
test('seeded campaign balance by class and stake', async () => {
  const samples = 150;
  for (const policy of ['random', 'greedy', 'resource-aware', 'planner'] as const) {
    for (const stake of ['torchlight', 'blood-moon'] as const) {
      const rows = [];
      const winRates: number[] = [];
      for (const cls of CLASSES) {
        let wins = 0,
          floors = 0;
        for (let seed = 0; seed < samples; seed++) {
          const rand = mulberry32(seed + 1221);
          let s = createRun({ mode: 'descent', stake, seed: 'balance-' + seed, classId: cls.id });
          while (!s.outcome) {
            if (s.actionCount >= 500) throw Error('Cycle ' + s.seed);
            s = step(s, policyAction(s, policy, rand), false);
          }
          assertRunInvariants(s);
          wins += Number(s.outcome === 'victory');
          floors += s.floor;
        }
        const rate = (wins / samples) * 100;
        winRates.push(rate);
        rows.push(cls.name + ' ' + wins + '/' + samples + ' (' + rate.toFixed(1) + '%) @' + (floors / samples).toFixed(2));
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      console.log(policy, stake, 'wins @mean floor', rows.join(' | '));
      if (policy === 'planner' && stake === 'torchlight') {
        const spread = Math.max(...winRates) - Math.min(...winRates);
        console.log('Planner Torchlight class spread:', spread.toFixed(1) + 'pp');
        for (const rate of winRates) {
          expect(rate).toBeGreaterThanOrEqual(25);
          expect(rate).toBeLessThanOrEqual(90);
        }
        expect(spread).toBeLessThanOrEqual(30);
      }
    }
  }
}, 240000);
