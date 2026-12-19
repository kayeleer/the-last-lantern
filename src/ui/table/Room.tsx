import { useMemo, type PointerEvent } from 'react';
import { BossSigil, CardBack, CardFace, RelicIcon } from '../../art';
import { audioEngine } from '../../audio';
import { BOSS_BY_ID, CLASS_BY_ID, ELITE_BY_ID, RELIC_BY_ID, SERVICE_BY_ID, SET_BONUSES, TUTORIAL_STEPS } from '../../content';
import { archetypeCount, canAvoid, computeCardPreview, isDescentMode, validateAction, type ActionPreview, type RunState } from '../../engine';
import type { CardInstance } from '../../engine/types';
import { computeCardTilt } from '../../fx';
import { cardAction, gameStore as game, targetAction, useGame } from '../../store/gameStore';
import { useDisplay } from '../../store/presentationStore';
import { useSettings } from '../../store/settingsStore';
import { bossLiveStatus, label } from '../common';

export function relicCounters(s: RunState) {
  const f = s.floorCounters,
    r = s.room,
    w = s.player.weapon;
  const once = (used?: boolean) => (used ? 'Spent' : 'Ready');
  const counters: Record<string, string> = {
    'skeleton-key': once(f.skeletonKeyUsed),
    'wrapped-knuckles': (f.barehandedKills % 3) + '/3',
    'glass-reservoir': once(r?.potionUsedInRoom),
    'red-ledger': f.redLedgerUsed + '/2',
    'broken-tooth': (f.barehandedKills % 3) + '/3',
    'copper-flask': f.copperFlaskUsed + '/3',
    'smoke-stained-cloak': f.smokeCloakUsed + '/3',
    'marked-coin': f.markedCoinUsed + '/3',
    'second-draught': once(f.secondDraughtUsed),
    'crooked-compass': once(f.crookedCompassUsed),
    'quicksilver-hilt': once(r?.quicksilverHiltUsed),
    'master-key': once(r?.masterKeyUsed),
    'golden-fang': once(r?.goldenFangUsed),
    'pit-fighters-belt': once(r?.pitFightersBeltUsed),
    'crimson-covenant': r?.crimsonCovenantArmed ? 'Armed' : once(r?.crimsonCovenantUsed),
    'crown-of-avarice': once(r?.crownOfAvariceUsed),
    'forgemasters-tongs': once(w?.tongsUsed),
    'the-unbroken-edge': once(w?.unbrokenEdgeUsed),
    'sword-knot': String(w?.lifetimeKills ?? 0) + ' kills',
    'runic-chisel': '−2g smith',
    'loaded-die': once(f.loadedDieUsed),
  };
  return counters;
}
export function relicDetails(s: RunState) {
  const c = s.player.classId && CLASS_BY_ID[s.player.classId];
  const count = relicCounters(s);
  return [
    ...(c ? [{ id: c.keepsakeId, name: c.keepsakeName, description: c.keepsakeDescription }] : []),
    ...s.relics.map((r) => {
      const d = RELIC_BY_ID[r.definitionId];
      return { ...d, description: d.description + ' ' + d.tooltip };
    }),
  ].map((x) => ({ ...x, counter: count[x.id] }));
}
export function RoomStatus({ s }: { s: RunState }) {
  const { activeRelic, relicCallout } = useDisplay();
  if (s.isTutorial)
    return (
      <div className="room-status lesson">
        <span>
          <b>
            {s.tutorialStep + 1}/{TUTORIAL_STEPS.length}
          </b>{' '}
          {s.room?.isTerminalRoom
            ? 'Resolve every remaining card. Fight the strongest monsters first to keep your cap high.'
            : s.tutorialStep === 7 && s.actionCount > 7
              ? 'Try fighting small monsters barehanded. Keep your fresh blade for the final room.'
              : TUTORIAL_STEPS[s.tutorialStep]}
        </span>
        <button onClick={game.skipTutorial}>Skip Tutorial</button>
      </div>
    );
  if (!isDescentMode(s.mode)) return null;
  const slots = relicDetails(s);
  const boss = s.activeBossId ? BOSS_BY_ID[s.activeBossId] : null;
  const bossStatus = boss ? bossLiveStatus(s) : null;
  const r = s.room;
  const buffs: Array<{
    id: string;
    text: string;
    tone: 'gold' | 'heal' | 'guard' | 'danger' | 'warn';
    title: string;
  }> = [];
  if (r) {
    if (s.floorCounters.phoenixAshArmed) {
      buffs.push({
        id: 'ash',
        text: 'Ash Ready',
        tone: 'gold',
        title: 'Phoenix Ash saves you from the next lethal hit at 1 HP this floor.',
      });
    }
    if (s.floorCounters.pendingEchoHeal > 0) {
      buffs.push({
        id: 'echo',
        text: 'Echo +' + s.floorCounters.pendingEchoHeal + ' HP',
        tone: 'heal',
        title: 'Heals on entering the next committed room.',
      });
    }
    if (s.floorCounters.sharpenPending) {
      buffs.push({
        id: 'sharpen',
        text: 'Sharpen +3',
        tone: 'gold',
        title: 'Next Dungeon weapon equipped gains +3 power.',
      });
    }
    if (r.crimsonCovenantArmed) {
      buffs.push({
        id: 'covenant',
        text: 'Covenant −4',
        tone: 'guard',
        title: 'Prevents 4 damage in your next combat this room.',
      });
    }
    if (
      s.activeBossId === 'mourning-bell' &&
      !r.mourningBellResolved &&
      ((r.committed ? r.committedRoomNumber : r.committedRoomNumber + 1) % 3 === 0) &&
      r.cardIds.some((cid) => cid === r.concealedCardId || s.cards[cid]?.kind === 'monster')
    ) {
      buffs.push({
        id: 'bell',
        text: 'Bell +4 dmg',
        tone: 'danger',
        title: 'First combat this room deals 4 extra damage.',
      });
    }
    if (s.floorCounters.forcedCommitAfterDoubleAvoid && !r.committed) {
      buffs.push({
        id: 'must-commit',
        text: 'Must Commit',
        tone: 'warn',
        title: 'Consecutive avoids exhausted; commit to this room.',
      });
    }
    const activeSets = new Map<string, { label: string; tips: string[]; id: string }>();
    for (const def of SET_BONUSES) {
      if (archetypeCount(s, def.archetype) >= def.tier) {
        const prev = activeSets.get(def.archetype);
        activeSets.set(def.archetype, {
          id: def.id,
          label: def.name,
          tips: prev ? [...prev.tips, def.description] : [def.description],
        });
      }
    }
    for (const item of activeSets.values()) {
      buffs.push({
        id: item.id,
        text: '✦ ' + item.label,
        tone: 'gold',
        title: item.tips.join(' | '),
      });
    }
  }
  return (
    <div className="room-status status-stack">
      {boss && (
        <button
          type="button"
          className="boss-strip"
          data-testid="boss-strip"
          onClick={() => game.overlay('boss')}
          title={boss.name + ' · ' + boss.description + (bossStatus ? ' · ' + bossStatus.text : '')}
        >
          <BossSigil bossId={boss.id} />
          <strong>{boss.name}</strong>
          <span>{boss.description}</span>
          {bossStatus && (
            <em className={'boss-counter' + (bossStatus.urgent ? ' is-urgent' : '')}>
              {bossStatus.text}
            </em>
          )}
        </button>
      )}
      {buffs.length > 0 && (
        <div className="active-buffs" data-testid="active-buffs" aria-label="Active floor effects">
          {buffs.map((b) => (
            <span key={b.id} className={'buff-chip tone-' + b.tone} title={b.title}>
              {b.text}
            </span>
          ))}
        </div>
      )}
      <div className="relics">
        {Array.from({ length: 5 }, (_, i) => {
          const item = slots[i];
          if (!item)
            return (
              <span key={i} className="empty-slot" aria-label="Empty relic slot">
                ◇
              </span>
            );
          const description = item.name + ' · ' + item.description + ' ' + (item.counter ?? '');
          return (
            <button
              key={i}
              className={activeRelic === item.id ? 'relic-trigger' : ''}
              aria-label={description}
              title={description}
              onClick={() => game.overlay('relics')}
            >
              <RelicIcon relicId={item.id} />
              {item.counter && <small>{item.counter}</small>}
              {relicCallout?.relicId === item.id && (
                <span key={relicCallout.id} className="relic-callout" aria-hidden="true">
                  {relicCallout.text}
                </span>
              )}
              <span role="tooltip">{description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
function tilt(e: PointerEvent<HTMLButtonElement>) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const { rotateX, rotateY } = computeCardTilt(el.getBoundingClientRect(), e.clientX, e.clientY);
  el.style.setProperty('--tilt-x', rotateX + 'deg');
  el.style.setProperty('--tilt-y', rotateY + 'deg');
}
function signedPillDelta(delta: number) {
  return delta > 0 ? '+' + delta : delta < 0 ? '−' + Math.abs(delta) : '0 NET';
}
function describeHpDelta(delta: number) {
  return delta > 0 ? 'gains ' + delta + ' HP net' : delta < 0 ? 'loses ' + Math.abs(delta) + ' HP' : 'net 0 HP';
}
function tacticalPill(
  s: RunState,
  card: CardInstance,
  armed: ActionPreview | null,
  bare: ActionPreview | null,
  other: ActionPreview | null,
): { text: string; tone: string; accessibleText: string } | null {
  if (card.kind === 'monster' && armed && bare) {
    if (armed.legal) {
      if (armed.lethal && bare.lethal) {
        return {
          text: '☠ LETHAL',
          tone: 'danger',
          accessibleText: 'lethal with both armed and barehanded attacks',
        };
      }
      if (armed.lethal) {
        return {
          text: '☠ ARM',
          tone: 'danger',
          accessibleText: 'armed attack is lethal; barehanded ' + describeHpDelta(bare.hpDelta),
        };
      }
      if (armed.savedByPhoenixAsh) {
        return {
          text: '✦ ASH → 1 HP',
          tone: 'warn',
          accessibleText: 'armed attack triggers Phoenix Ash and leaves 1 HP',
        };
      }
      if (armed.weaponBreaks) {
        if (bare.cleanKill) {
          return {
            text: '✊ CLEAN · BRK',
            tone: 'clean',
            accessibleText: 'barehanded clean kill; armed attack breaks weapon',
          };
        }
        return {
          text: '⚔ BREAK',
          tone: 'warn',
          accessibleText: 'armed attack breaks weapon, ' + describeHpDelta(armed.hpDelta),
        };
      }
      if (armed.usesQuicksilverHilt) {
        if (armed.cleanKill) {
          return {
            text: '⚔ HILT · 0',
            tone: 'clean',
            accessibleText: 'Quicksilver Hilt clean kill, 0 HP lost',
          };
        }
        return {
          text: '⚔ HILT ' + signedPillDelta(armed.hpDelta),
          tone: 'warn',
          accessibleText: 'Quicksilver Hilt attack ' + describeHpDelta(armed.hpDelta),
        };
      }
      if (armed.cleanKill) {
        return {
          text: '⚔ CLEAN',
          tone: 'clean',
          accessibleText: 'armed clean kill, 0 HP lost',
        };
      }
      if (bare.cleanKill) {
        return {
          text: '✊ CLEAN',
          tone: 'clean',
          accessibleText: 'barehanded clean kill, 0 HP lost',
        };
      }
      return {
        text: '⚔ ' + signedPillDelta(armed.hpDelta),
        tone: 'armed',
        accessibleText: 'armed attack ' + describeHpDelta(armed.hpDelta),
      };
    }
    if (bare.lethal) {
      return {
        text: '☠ LETHAL',
        tone: 'danger',
        accessibleText: 'barehanded attack is lethal',
      };
    }
    if (bare.savedByPhoenixAsh) {
      return {
        text: '✦ ASH → 1 HP',
        tone: 'warn',
        accessibleText: 'barehanded attack triggers Phoenix Ash and leaves 1 HP',
      };
    }
    if (bare.cleanKill) {
      return {
        text: '✊ CLEAN',
        tone: 'clean',
        accessibleText: 'barehanded clean kill, 0 HP lost',
      };
    }
    return s.player.weapon
      ? {
          text: '✊ ' + signedPillDelta(bare.hpDelta) + ' · CAP',
          tone: 'bare',
          accessibleText: 'weapon cap exceeded; barehanded ' + describeHpDelta(bare.hpDelta),
        }
      : {
          text: '✊ ' + signedPillDelta(bare.hpDelta),
          tone: 'bare',
          accessibleText: 'barehanded attack ' + describeHpDelta(bare.hpDelta),
        };
  }
  if (card.kind === 'weapon' && other) {
    const power = other.weaponPowerEffective ?? card.rank;
    if (other.guardDelta > 0) {
      return {
        text: '♦ POW ' + power + ' +' + other.guardDelta + '🛡',
        tone: 'equip',
        accessibleText: 'equip weapon, power ' + power + ', plus ' + other.guardDelta + ' guard',
      };
    }
    if (s.floorCounters.sharpenPending || power !== card.rank) {
      return {
        text: '♦ POW ' + power + ' ✦',
        tone: 'equip',
        accessibleText: 'equip upgraded weapon, power ' + power,
      };
    }
    if (card.enchantment) {
      return {
        text: '♦ POW ' + power + ' ✦',
        tone: 'equip',
        accessibleText: 'equip enchanted weapon, power ' + power,
      };
    }
    return {
      text: '♦ POWER ' + power,
      tone: 'equip',
      accessibleText: 'equip weapon, power ' + power,
    };
  }
  if (card.kind === 'potion' && other) {
    const wasted = other.warnings.some((w) => w.code === 'WASTED_POTION');
    const hasEcho = !s.room?.isTerminalRoom && other.warnings.some((w) => w.code === 'ECHO_PENDING');
    const hasCov = other.triggers.some((t) => t.sourceId === 'crimson-covenant');
    if (wasted) {
      return { text: '♥ 0 HP', tone: 'muted', accessibleText: 'potion restores 0 HP' };
    }
    if (other.actualHeal > 0 && other.guardDelta > 0) {
      return {
        text: '♥ +' + other.actualHeal + ' +' + other.guardDelta + '🛡',
        tone: 'heal',
        accessibleText:
          'potion restores ' + other.actualHeal + ' HP and ' + other.guardDelta + ' guard',
      };
    }
    if (other.actualHeal > 0) {
      return {
        text: '♥ +' + other.actualHeal + ' HP',
        tone: 'heal',
        accessibleText: 'potion restores ' + other.actualHeal + ' HP',
      };
    }
    if (other.guardDelta > 0) {
      return {
        text: '🛡 +' + other.guardDelta + ' GUARD',
        tone: 'armed',
        accessibleText: 'potion grants ' + other.guardDelta + ' guard',
      };
    }
    if (other.goldDelta > 0) {
      return {
        text: '✦ +' + other.goldDelta + 'g',
        tone: 'equip',
        accessibleText: 'potion grants ' + other.goldDelta + ' gold',
      };
    }
    if (hasEcho) {
      return {
        text: '✦ ECHO +2',
        tone: 'heal',
        accessibleText: 'potion queues 2 HP echo heal',
      };
    }
    if (hasCov) {
      return {
        text: '🛡 COVENANT',
        tone: 'armed',
        accessibleText: 'potion arms Crimson Covenant',
      };
    }
    return s.player.hp === s.player.maxHp
      ? { text: '♥ FULL', tone: 'muted', accessibleText: 'already at full HP' }
      : { text: '♥ 0 HP', tone: 'muted', accessibleText: 'potion restores 0 HP' };
  }
  return null;
}
function RoomCard({
  s,
  id,
  index,
  foresight,
}: {
  s: RunState;
  id: string;
  index: number;
  foresight?: { text: string; tone: 'danger' | 'carry' } | null;
}) {
  const { selectedCardId } = useGame();
  const { revealedCardId } = useDisplay();
  const { cosmetics, reducedMotion, animationSpeed } = useSettings();
  const concealed = s.room!.concealedCardId === id;
  const card = concealed ? null : s.cards[id];
  const { armedPreview, barePreview, actionPreview } = useMemo(() => {
    if (!card) return { armedPreview: null, barePreview: null, actionPreview: null };
    if (card.kind === 'monster') {
      const armedAct = cardAction(s, id, 'armed');
      const bareAct = cardAction(s, id, 'barehanded');
      return {
        armedPreview: armedAct ? computeCardPreview(s, armedAct) : null,
        barePreview: bareAct ? computeCardPreview(s, bareAct) : null,
        actionPreview: null,
      };
    }
    const act = cardAction(s, id);
    return {
      armedPreview: null,
      barePreview: null,
      actionPreview: act ? computeCardPreview(s, act) : null,
    };
  }, [s, id, card]);
  const pill = card ? tacticalPill(s, card, armedPreview, barePreview, actionPreview) : null;
  const target = targetAction(s, id);
  const ineligible = !!target && !!validateAction(s, target);
  const coin =
    card?.carriedFromPrevRoom &&
    card.kind === 'monster' &&
    s.relics.some((x) => x.definitionId === 'marked-coin') &&
    s.floorCounters.markedCoinUsed < 3;
  const hiddenText = 'Concealed · Resolve 1 card to reveal';
  const flipping = revealedCardId === id;
  return (
    <button
      data-testid={'room-card-' + index}
      data-card-id={id}
      data-foresight-tone={foresight?.tone}
      className={
        'card-pos' +
        (animationSpeed === 'instant' ? '' : ' is-dealing') +
        (flipping ? ' is-flipping' : '')
      }
      disabled={concealed || ineligible}
      aria-pressed={!concealed && selectedCardId === id}
      aria-label={
        card
          ? label(card) +
            ' ' +
            card.kind +
            (card.elite ? ' · Elite ' + ELITE_BY_ID[card.elite].name + ' (' + ELITE_BY_ID[card.elite].combatRule + ')' : '') +
            (card.enchantment ? ' · ' + SERVICE_BY_ID[card.enchantment].name : '') +
            (actionPreview?.weaponPowerEffective != null && actionPreview.weaponPowerEffective !== card.rank
              ? ' · effective power ' + actionPreview.weaponPowerEffective
              : '') +
            (actionPreview?.effectiveHeal != null && actionPreview.effectiveHeal !== card.rank
              ? ' · effective heal ' + actionPreview.effectiveHeal
              : '') +
            (pill ? ' · ' + pill.accessibleText : '') +
            (foresight ? ' · ' + foresight.text : '')
          : hiddenText
      }
      onClick={() => game.selectCard(id, true)}
      onPointerEnter={() => {
        if (!concealed && !ineligible) audioEngine.sfx.playCardHover();
      }}
      onPointerMove={reducedMotion || animationSpeed === 'instant' || concealed || ineligible ? undefined : tilt}
      onPointerLeave={(e) => {
        e.currentTarget.style.removeProperty('--tilt-x');
        e.currentTarget.style.removeProperty('--tilt-y');
      }}
    >
      <span
        className="card-flight"
        style={{ animationDelay: (reducedMotion ? 0 : index * (animationSpeed === 'fast' ? 20 : 45)) + 'ms' }}
      >
        <span className="card-hover">
          <span className="card-press">
            <span className="card-face">
              {card ? (
                <CardFace
                  card={card}
                  effectivePower={actionPreview?.weaponPowerEffective ?? undefined}
                  effectiveHeal={actionPreview?.effectiveHeal}
                />
              ) : (
                <>
                  <CardBack backId={cosmetics.cardBackId} />
                  <span className="concealed">{hiddenText}</span>
                </>
              )}
            </span>
            {card?.carriedFromPrevRoom && !foresight && (
              <span className="card-tag">{coin ? 'Marked Coin · +2g' : 'Carried'}</span>
            )}
            {foresight && (
              <span
                className={'foresight-pill tone-' + foresight.tone}
                data-foresight={foresight.text}
                aria-hidden="true"
              />
            )}
            {pill && (
              <span
                className={'tactical-pill tone-' + pill.tone}
                data-pill={pill.text}
                aria-hidden="true"
              />
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
export function Room({ s }: { s: RunState }) {
  const { showHints } = useSettings();
  const { selectedCardId, selectedMethod, selectedBeltSlot, exchangeMode } = useGame();
  const r = s.room!;
  const selectedArmedPreview = useMemo(() => {
    if (exchangeMode || selectedBeltSlot !== null || !selectedCardId || selectedMethod === 'barehanded')
      return null;
    if (s.cards[selectedCardId]?.kind !== 'monster') return null;
    const act = cardAction(s, selectedCardId, 'armed');
    return act ? computeCardPreview(s, act) : null;
  }, [s, selectedCardId, selectedMethod, selectedBeltSlot, exchangeMode]);
  const capLockedIds = useMemo(
    () => new Set(selectedArmedPreview?.legal ? selectedArmedPreview.capDropLostCardIds : []),
    [selectedArmedPreview],
  );
  const selectedWeaponBreaks = !!selectedArmedPreview?.weaponBreaks;
  const carryCardId =
    !exchangeMode &&
    selectedBeltSlot === null &&
    !r.isTerminalRoom &&
    r.resolvedInRoom === 2 &&
    r.cardIds.length === 2 &&
    selectedCardId &&
    r.cardIds.includes(selectedCardId)
      ? (r.cardIds.find((cid) => cid !== selectedCardId && cid !== r.concealedCardId) ?? null)
      : null;
  return (
    <section className="room-stage" aria-label="Current room">
      <RoomStatus s={s} />
      <div className="room-grid">
        {r.cardIds.map((id, i) => {
          const card = id !== r.concealedCardId ? s.cards[id] : null;
          let foresight: { text: string; tone: 'danger' | 'carry' } | null = null;
          if (capLockedIds.has(id)) {
            const labelText = selectedWeaponBreaks ? 'BREAK LOCK' : 'CAP LOCK';
            foresight = {
              text: carryCardId === id ? labelText + ' →' : labelText,
              tone: 'danger',
            };
          } else if (carryCardId === id && card) {
            const coinCarry =
              card.kind === 'monster' &&
              s.relics.some((x) => x.definitionId === 'marked-coin') &&
              s.floorCounters.markedCoinUsed < 3;
            foresight = { text: coinCarry ? '→ +2g CARRY' : '→ CARRIES', tone: 'carry' };
          }
          return (
            <RoomCard
              s={s}
              id={id}
              index={i}
              foresight={foresight}
              key={id === r.concealedCardId ? 'veil' : id}
            />
          );
        })}
      </div>
      <div className="room-info">
        {showHints &&
          (r.isTerminalRoom
            ? 'Resolve every remaining card.'
            : r.resolvedInRoom === 2
              ? 'Pick 1 card to resolve — the last card carries into Room ' +
                (r.committedRoomNumber + 1) +
                '.'
              : canAvoid(s)
                ? 'Resolve three cards or avoid this room.'
                : 'The last card carries into the next room.')}
      </div>
    </section>
  );
}
