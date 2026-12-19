import { cardDisplayName } from '../content';
import type { GameAction } from './actions';
import type { GameEvent, TransitionResult } from './events';
import { drawRevealCount, type Tx } from './internal';
import { armedEligibility, effectiveWeaponPower, ordinaryLimit } from './rules/combat';
import { threat } from './rules/scoring';
import { isDescentMode, type ActionPreview, type PreviewWarning, type PublicDeckTracker, type RunState } from './types';

export function getPublicDeckTracker(s: RunState): PublicDeckTracker {
  const r = s.room,
    ids = [...(r?.cardIds ?? []), ...s.drawPile];
  const counts = {
    monster: {} as Record<number, number>,
    weapon: {} as Record<number, number>,
    potion: {} as Record<number, number>,
  };
  let remainingWeaponCount = 0,
    remainingPotionCount = 0;
  for (const id of ids) {
    const c = s.cards[id],
      group = counts[c.kind];
    group[c.rank] = (group[c.rank] ?? 0) + 1;
    if (c.kind === 'weapon') remainingWeaponCount++;
    if (c.kind === 'potion') remainingPotionCount++;
  }
  const revealCount = drawRevealCount(s);
  const topRevealedDrawCards = isDescentMode(s.mode)
    ? s.drawPile.slice(0, r?.oraclesEyeActive ? Math.max(5, revealCount) : revealCount).map((id) => s.cards[id])
    : [];
  return {
    drawPileCount: s.drawPile.length,
    discardCount: s.discardPile.length,
    totalFloorCards: Object.values(s.cards).filter((c) => !c.isClassStarter).length,
    remainingMonstersByRank: counts.monster,
    remainingWeaponsByRank: counts.weapon,
    remainingPotionsByRank: counts.potion,
    remainingMonsterThreat: threat(s, ids),
    remainingWeaponCount,
    remainingPotionCount,
    discardedCards: s.discardPile.map((id) => s.cards[id]),
    activeBossId: s.activeBossId,
    topRevealedDrawCards,
    roomConcealedCount: Number(!!r?.concealedCardId),
    weaponHasNoPublicTargets:
      !!s.player.weapon &&
      !Object.entries(counts.monster).some(
        ([rank, count]) => count > 0 && armedEligibility(s, Number(rank)).legal,
      ),
  };
}
export const projectDeckTracker = getPublicDeckTracker;

// Whitelist arithmetic and pre-action visible targets. Never serialize the cloned room, offers, draws or event payloads.
export function projectPreview(s: RunState, a: GameAction, result: TransitionResult, tx?: Tx): ActionPreview {
  const next = result.state,
    p = s.player,
    q = next.player,
    events: readonly GameEvent[] = result.events;
  const warnings: PreviewWarning[] = [];
  function warn(
    code: PreviewWarning['code'],
    title: string,
    detail: string,
    severity: PreviewWarning['severity'] = 'warning',
  ) {
    warnings.push({ code, title, detail, severity });
  }
  const selected = 'cardId' in a ? a.cardId : 'targetCardId' in a ? a.targetCardId : undefined;
  const cardId =
    selected && s.room?.cardIds.includes(selected) && selected !== s.room.concealedCardId
      ? selected
      : undefined;
  const method = a.type === 'RESOLVE_MONSTER' ? a.method : undefined;
  const potion = events.find((e) => e.type === 'POTION_RESOLVED'),
    equip = events.find((e) => e.type === 'WEAPON_EQUIPPED');
  const weaponBreaks = events.some((e) => e.type === 'WEAPON_BROKEN'),
    cleanKill = events.some((e) => e.type === 'MONSTER_DEFEATED' && e.cleanKill),
    saved = events.some((e) => e.type === 'PHOENIX_ASH_TRIGGERED');
  const hilt = events.some((e) => e.type === 'COMBAT_STARTED' && e.usesQuicksilverHilt);
  const lethal = result.accepted && next.outcome === 'defeat',
    replacesWeapon = !!equip?.replacedWeaponCardId;
  const prior = ordinaryLimit(s),
    after = ordinaryLimit(next);
  const visible = (s.room?.cardIds ?? [])
    .filter((id) => id !== cardId && id !== s.room?.concealedCardId)
    .map((id) => s.cards[id])
    .filter((c) => c.kind === 'monster');
  const lostCards =
    method === 'armed' && result.accepted
      ? visible.filter(
          (c) =>
            armedEligibility(s, c.rank).legal &&
            (weaponBreaks || !armedEligibility(next, c.rank).legal),
        )
      : [];
  const lost = lostCards.map((c) => cardDisplayName(c.suit, c.rank));
  const lostIds = lostCards.map((c) => c.id);
  const hiddenTargetRejection =
    !result.accepted && (result.reason === 'CARD_CONCEALED' || result.reason === 'CARD_NOT_IN_ROOM');
  if (!result.accepted) {
    if (!hiddenTargetRejection && method === 'armed')
      warn('ARMED_ILLEGAL', 'Armed attack unavailable', result.message);
  } else {
    if (weaponBreaks)
      warn(
        'WEAPON_BREAKS',
        'Weapon breaks',
        'The Hollow King destroys this weapon and its trophies.',
        'danger',
      );
    else if (
      method === 'armed' &&
      after < prior &&
      (prior - after >= 5 || (visible.length && !visible.some((c) => armedEligibility(next, c.rank).legal)))
    )
      warn(
        'CAP_DROP',
        'Cap drop',
        'Ordinary limit drops from ' +
          prior +
          ' to ' +
          after +
          '.' +
          (lost.length ? ' Lost targets include ' + lost.join(', ') + '.' : ''),
      );
    if (lethal) warn('LETHAL', 'Lethal', 'This action ends the run.', 'danger');
    if (saved) warn('PHOENIX_ASH_SAVES', 'Phoenix Ash', 'Survive at 1 HP before rewards.', 'info');
    if (hilt) warn('HILT_USED', 'Use Hilt', 'Spend this room’s extended reach.');
    if (replacesWeapon) warn('REPLACE_WEAPON', 'Replace weapon', 'Discard the old weapon and its trophies.');
    if (potion?.wasted)
      warn(
        'WASTED_POTION',
        s.challengeId === 'dry-well' ? 'Dry Well' : 'Wasted potion',
        s.challengeId === 'dry-well'
          ? 'Dry Well blocks heart-card healing.'
          : 'The potion allowance is spent.',
      );
    if (potion?.usedSecondDraught)
      warn('SECOND_DRAUGHT', 'Second Draught', 'Drink at half strength.', 'info');
    if (potion?.overheal)
      warn('OVERHEAL', 'Overheal', potion.overheal + ' healing exceeds the HP cap.', 'info');
    if (tx?.trace.some((x) => x.sourceId === 'echo' && x.stat === 'rule'))
      warn(
        'ECHO_PENDING',
        'Echo',
        s.room?.isTerminalRoom ? 'Expires at floor end.' : 'Heal on the next committed room.',
        'info',
      );
    if (tx?.trace.some((x) => x.sourceId === 'mourning-bell'))
      warn('MOURNING_BELL', 'Mourning Bell', 'Add 4 incoming damage.');
    if (tx?.trace.some((x) => x.sourceId === 'twin-executioners'))
      warn('EXECUTIONERS', 'Twin Executioners', 'Add 3 incoming damage.');
    if (a.type === 'SHOP_APPLY_SERVICE' && a.serviceId === 'banish')
      warn('BANISH_ROOM_CHANGE', 'Banish', 'The next floor has one fewer card.', 'info');
  }
  const powerState = equip || a.type === 'ADVANCE_FLOOR' ? next : s;
  const publicReason = !result.accepted
    ? hiddenTargetRejection
      ? 'CARD_NOT_IN_ROOM'
      : result.reason
    : undefined;
  const publicSummary = result.accepted
    ? next.history.at(-1)!.summary.replace(/ · Found .+$/, '') + ' · ' + q.hp + ' HP · ' + q.guard + ' guard'
    : hiddenTargetRejection
      ? 'Target card is not selectable.'
      : result.message;
  return {
    revision: s.revision,
    legal: result.accepted,
    ...(publicReason ? { reason: publicReason } : {}),
    actionType: a.type,
    ...(cardId ? { cardId } : {}),
    ...(method ? { method } : {}),
    hpBefore: p.hp,
    hpAfter: q.hp,
    hpDelta: q.hp - p.hp,
    guardBefore: p.guard,
    guardAfter: q.guard,
    guardDelta: q.guard - p.guard,
    goldDelta: q.gold - p.gold,
    scoreDelta: next.score - s.score,
    capBefore: p.weapon?.cap ?? null,
    capAfter: q.weapon?.cap ?? null,
    weaponPowerEffective: powerState.player.weapon ? effectiveWeaponPower(powerState) : null,
    weaponBreaks,
    usesQuicksilverHilt: hilt,
    lethal,
    cleanKill,
    savedByPhoenixAsh: saved,
    triggers: tx?.trace ?? [],
    warnings,
    summary: publicSummary,
    capDropLostTargets: lost,
    capDropLostCardIds: lostIds,
    replacesWeapon,
    discardedSlainCount: equip?.discardedSlainCount ?? 0,
    effectiveHeal: potion?.effectiveHeal ?? 0,
    actualHeal: potion?.actualHeal ?? 0,
    overheal: potion?.overheal ?? 0,
  };
}
