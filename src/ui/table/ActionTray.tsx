import { CONSUMABLE_BY_ID, ELITE_BY_ID } from '../../content';
import {
  computeCardPreview,
  isDescentMode,
  validateAction,
  type ActionPreview,
  type GameAction,
  type RunState,
} from '../../engine';
import { cardAction, gameStore as game, targetAction, useGame } from '../../store/gameStore';
import { capSign, label, Trace } from '../common';

function cost(p: ActionPreview) {
  if (p.hpDelta === 0) return 'Net 0 HP';
  const hp = p.hpDelta > 0 ? 'Gain ' + p.hpDelta : 'Lose ' + Math.abs(p.hpDelta);
  return hp + ' HP';
}
function changes(p: ActionPreview) {
  return [
    p.guardDelta && (p.guardDelta > 0 ? '+' : '') + p.guardDelta + ' guard',
    p.goldDelta && (p.goldDelta > 0 ? '+' : '') + p.goldDelta + 'g',
  ]
    .filter(Boolean)
    .join(' · ');
}
function warnings(p: ActionPreview) {
  return p.warnings
    .filter((w) => !['ARMED_ILLEGAL', 'HILT_USED', 'OVERHEAL'].includes(w.code))
    .map((w) => (
      <small key={w.code} className={w.severity === 'info' ? 'heal' : 'danger'} title={w.detail}>
        {w.code === 'REPLACE_WEAPON'
          ? 'REPLACES WEAPON'
          : w.code === 'WASTED_POTION'
            ? w.title === 'Dry Well'
              ? 'DRY WELL (0 HP)'
              : 'WASTED POTION (0 HP)'
            : '⚠ ' + w.title.toUpperCase()}
      </small>
    ));
}
export function ActionTray({ s }: { s: RunState }) {
  const {
    pendingLethalAction: lethal,
    selectedCardId: id,
    selectedMethod,
    altExpanded,
    selectedBeltSlot: slot,
    exchangeMode,
  } = useGame();
  const card = id ? s.cards[id] : null;
  const item = slot !== null ? s.belt[slot] : null;
  const def = item && CONSUMABLE_BY_ID[item.definitionId];
  const targeting = !!def || !!exchangeMode;
  const target = targetAction(s, id ?? undefined);
  const actions: GameAction[] =
    card && !targeting
      ? card.kind === 'monster'
        ? [cardAction(s, card.id, 'armed')!, cardAction(s, card.id, 'barehanded')!]
        : [cardAction(s, card.id)!]
      : [];
  const previews = actions.map((a) => computeCardPreview(s, a));
  const targetReason = target && validateAction(s, target);
  return (
    <footer className="action-tray" aria-label="Actions">
      {lethal ? (
        <>
          <div className="target-instruction" role="alert">
            <b className="danger">Lethal action</b>
            <small>
              {lethal.type === 'RESOLVE_MONSTER'
                ? label(s.cards[lethal.cardId]) + ' · ' + lethal.method + ' ends the run.'
                : 'This action ends the run.'}
            </small>
          </div>
          <button data-testid="btn-confirm-lethal" className="btn fatal" onClick={game.confirm}>
            Confirm Defeat
          </button>
          <button className="btn" autoFocus onClick={game.cancelLethal}>
            Cancel
          </button>
        </>
      ) : targeting ? (
        <>
          <div className="target-instruction">
            <b>{def?.name ?? (exchangeMode === 'keepsake' ? 'Skeleton Key' : 'Master Key')}</b>
            <small>{def?.description ?? 'Select a visible card to exchange.'}</small>
          </div>
          <button className="btn primary" disabled={!target || !!targetReason} onClick={game.confirm}>
            {targetReason === 'CONSUMABLE_NOT_USEFUL'
              ? 'No effect'
              : !card && (def?.requiresTarget || exchangeMode)
                ? 'Pick a target'
                : (exchangeMode ? 'Exchange' : 'Use') + (card ? ' ' + label(card) : '')}
          </button>
          <button className="btn" onClick={game.cancel}>
            Cancel
          </button>
        </>
      ) : !card ? (
        <div className="idle-prompt">
          <span>◇</span> Select a card to preview <span>◇</span>
        </div>
      ) : (
        <>
          {actions.map((action, i) => {
            const p = previews[i];
            const armed = p.method === 'armed',
              combat = !!p.method;
            const name = armed
              ? 'Armed' + (p.usesQuicksilverHilt ? ' · Use Hilt' : '')
              : combat
                ? 'Barehanded'
                : (card.kind === 'weapon' ? 'Equip ' : 'Drink ') + label(card);
            const cap = armed
              ? p.weaponBreaks
                ? 'Breaks'
                : 'Cap ' + (p.capBefore ?? 'Any') + ' → ' + (p.capAfter ?? 'Any')
              : 'Keep Cap';
            const cleanKill = combat && p.legal && p.cleanKill;
            const wastedPotion =
              card.kind === 'potion' &&
              (p.warnings.some((w) => w.code === 'WASTED_POTION') ||
                (p.actualHeal === 0 &&
                  p.guardDelta <= 0 &&
                  p.goldDelta <= 0 &&
                  !(!s.room?.isTerminalRoom && p.warnings.some((w) => w.code === 'ECHO_PENDING')) &&
                  !p.triggers.some((t) => t.sourceId === 'crimson-covenant')));
            const warnAction = p.legal && !p.lethal && (p.savedByPhoenixAsh || p.weaponBreaks);
            const toneClass = !p.legal
              ? ''
              : p.lethal
                ? 'lethal'
                : warnAction
                  ? 'tone-warn'
                  : cleanKill
                    ? 'tone-clean'
                    : armed
                      ? 'tone-armed'
                      : combat
                        ? 'tone-bare'
                        : card.kind === 'weapon'
                          ? 'tone-equip'
                          : wastedPotion
                            ? 'tone-muted'
                            : 'tone-heal';
            const detail = combat
              ? (p.savedByPhoenixAsh
                  ? 'Survive at 1 HP'
                  : cleanKill && isDescentMode(s.mode)
                    ? 'Clean · Streak ×' + (s.streak.count + 1)
                    : cleanKill
                      ? 'Clean Kill · 0 HP'
                      : cost(p)) +
                ' · ' +
                cap
              : card.kind === 'weapon'
                ? 'Power ' + p.weaponPowerEffective + ' · Cap Any'
                : p.actualHeal === 0 && p.guardDelta > 0
                  ? 'Full HP · +' + p.guardDelta + ' guard'
                  : p.actualHeal === 0 && p.goldDelta > 0
                    ? 'Full HP · +' + p.goldDelta + 'g'
                    : 'Heal ' + p.actualHeal + ' HP' + (p.overheal ? ' · ' + p.overheal + ' excess' : '');
            const keyHint = armed ? 'A' : combat ? 'B' : 'Enter';
            const reason =
              p.reason === 'NO_WEAPON_EQUIPPED'
                ? 'No weapon'
                : p.reason === 'WEAPON_CAP_EXCEEDED'
                  ? 'Requires ' + capSign(s) + ' ' + p.capBefore
                  : p.summary;
            return (
              <button
                key={name}
                data-testid={'btn-' + (p.method ?? (card.kind === 'weapon' ? 'equip' : 'potion'))}
                className={'btn choice ' + toneClass}
                title={p.legal ? name + ' (' + keyHint + ')' : reason}
                aria-pressed={combat && p.legal ? selectedMethod === p.method : undefined}
                disabled={!p.legal}
                onClick={() => game.request(action)}
              >
                <b>
                  {name}
                  {p.legal && <kbd className="kbd-hint">{keyHint}</kbd>}
                </b>
                <small>{p.legal ? detail : reason}</small>
                {p.legal && changes(p) && <small>{changes(p)}</small>}
                {p.legal && combat && card.elite && (
                  <small className="gold" title={ELITE_BY_ID[card.elite].bountyRule}>
                    ★{' '}
                    {card.elite === 'armored'
                      ? '+3 guard · +100'
                      : card.elite === 'hoarder'
                        ? '+4g · +100'
                        : '+3 HP · +item?'}
                  </small>
                )}
                {warnings(p)}
              </button>
            );
          })}
          <button className="btn math" aria-expanded={altExpanded} onClick={() => game.math(!altExpanded)}>
            Math
          </button>
          {altExpanded && (
            <section className="math-panel panel overlay-scroll" aria-label="Calculation trace">
              <div className="between">
                <h3>Calculation · {label(card)}</h3>
                <button onClick={() => game.math(false)}>Close</button>
              </div>
              {previews.map((p, i) => (
                <div key={i}>
                  <b>{p.summary}</b>
                  {p.replacesWeapon && (
                    <p>Discard the equipped weapon and {p.discardedSlainCount} trophies.</p>
                  )}
                  <Trace steps={p.triggers} />
                  {p.warnings.map((w) => (
                    <p key={w.code}>{w.detail}</p>
                  ))}
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </footer>
  );
}
