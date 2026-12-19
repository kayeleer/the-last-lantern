import { CardBack, ConsumableIcon } from '../../art';
import { CONSUMABLE_BY_ID } from '../../content';
import { isDescentMode, validateAction, type PublicDeckTracker, type RunState } from '../../engine';
import { gameStore as game, useGame } from '../../store/gameStore';
import { useSettings } from '../../store/settingsStore';
import { label } from '../common';

function shortConsumableName(name: string) {
  const first = name.split(/[\s-]+/)[0] ?? name;
  return first.length > 8 ? first.slice(0, 7) + '…' : first;
}
export function DeckRail({ s, tracker: t }: { s: RunState; tracker: PublicDeckTracker }) {
  const { cosmetics } = useSettings();
  const { selectedBeltSlot, exchangeMode } = useGame();
  const r = s.room!;
  const reason = validateAction(s, { type: 'AVOID_ROOM', expectedRevision: s.revision });
  const why =
    reason === 'AVOID_CONSECUTIVE'
      ? 'Already avoided'
      : reason === 'AVOID_AFTER_COMMIT'
        ? 'Room committed'
        : reason === 'AVOID_TERMINAL_ROOM'
          ? 'Terminal room'
          : reason === 'AVOID_BOSS_FORBIDDEN'
            ? 'Blocked by The Gaoler'
            : reason === 'AVOID_NOT_ALLOWED'
              ? 'Blocked by Iron Vow'
              : '';
  const key = r.committed
    ? s.relics.some((x) => x.definitionId === 'master-key')
      ? 'master-key'
      : null
    : s.player.keepsakeId === 'skeleton-key'
      ? 'keepsake'
      : null;
  const loadedDie = s.player.keepsakeId === 'loaded-die';
  const loadedDieReason = loadedDie
    ? validateAction(s, { type: 'USE_KEEPSAKE_REROLL_ROOM', expectedRevision: s.revision })
    : null;
  const loadedDieWhy =
    loadedDieReason === 'EXCHANGE_ALREADY_USED'
      ? 'Used this floor'
      : loadedDieReason === 'EXCHANGE_REQUIRES_PRECOMMIT'
        ? 'Room committed'
        : loadedDieReason === 'EMPTY_DRAW_PILE'
          ? 'No draws left'
          : 'Loaded Die unavailable';
  return (
    <aside className="deck-rail" aria-label="Dungeon">
      <button className="pile" onClick={() => game.overlay('tracker')} title="Deck Tracker (D)">
        <span className="dungeon">
          <CardBack backId={cosmetics.cardBackId} />
          <b>{t.drawPileCount}</b>
        </span>
        <span>Dungeon · {t.drawPileCount}</span>
        <small>Discard {t.discardCount}</small>
        {!!t.topRevealedDrawCards.length && (
          <strong className="gold">Next {t.topRevealedDrawCards.map(label).join(' ')}</strong>
        )}
      </button>
      {isDescentMode(s.mode) && (
        <div className="belt">
          {([0, 1] as const).map((i) => {
            const item = s.belt[i],
              def = item && CONSUMABLE_BY_ID[item.definitionId];
            const text = def ? def.name + ' · ' + def.description : 'Empty belt slot';
            return (
              <button
                key={i}
                className="btn"
                data-testid={'belt-' + i}
                title={text}
                aria-label={text}
                aria-pressed={selectedBeltSlot === i}
                onClick={() => game.belt(i)}
                disabled={!item}
              >
                {item ? <ConsumableIcon consumableId={item.definitionId} /> : <span>+</span>}
                <small className="kbd-hint">{i ? 'E' : 'Q'}</small>
                <small className="touch-hint">{def ? shortConsumableName(def.name) : 'Slot'}</small>
              </button>
            );
          })}
        </div>
      )}
      {(key || loadedDie) && (
        <div className={key && loadedDie ? 'rail-keys two-up' : 'rail-keys'}>
          {key && (
            <button
              className="btn key"
              aria-pressed={exchangeMode === key}
              disabled={
                !t.drawPileCount || (key === 'keepsake' ? s.floorCounters.skeletonKeyUsed : r.masterKeyUsed)
              }
              onClick={() => game.exchange(key)}
            >
              {key === 'keepsake' ? 'Skeleton Key' : 'Master Key'}
            </button>
          )}
          {loadedDie && (
            <button
              className="btn key"
              data-testid="btn-loaded-die"
              disabled={!!loadedDieReason}
              title={
                loadedDieReason
                  ? loadedDieWhy
                  : 'Reroll this room once per floor without using Avoid'
              }
              onClick={() => game.dispatch({ type: 'USE_KEEPSAKE_REROLL_ROOM', expectedRevision: s.revision })}
            >
              <span className="kbd-hint">Loaded Die {s.floorCounters.loadedDieUsed ? '(Used)' : ''}</span>
              <span className="touch-hint">Die{s.floorCounters.loadedDieUsed ? ' ×' : ''}</span>
            </button>
          )}
        </div>
      )}
      <div className="avoid" title={why || 'Move this room to the bottom (F)'}>
        <button className="btn" data-testid="btn-avoid" disabled={!!reason} onClick={game.avoid}>
          Avoid Room <kbd>F</kbd>
          {why && <small>{why}</small>}
        </button>
      </div>
    </aside>
  );
}
