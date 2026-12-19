import { useState } from 'react';
import { CardFace } from '../../art';
import { audioEngine } from '../../audio';
import type { RunState } from '../../engine';
import { gameStore as game } from '../../store/gameStore';
import { Page, Utilities } from '../common';

export function ScoutScreen({ s }: { s: RunState }) {
  const scout = s.scout!,
    expectedRevision = s.revision;
  const [first, choose] = useState<number | null>(null);
  function playFlip() {
    void audioEngine.unlock().then((ok) => {
      if (ok) audioEngine.sfx.playCardFlip();
    });
  }
  function swap(i: number) {
    if (first === null || first === i) {
      playFlip();
      choose(first === i ? null : i);
      return;
    }
    if (game.dispatch({ type: 'SCOUT_SWAP', expectedRevision, indexA: first, indexB: i })) {
      playFlip();
    }
    choose(null);
  }
  function descend() {
    if (game.dispatch({ type: 'SCOUT_CONFIRM', expectedRevision }))
      game.dispatch({ type: 'ADVANCE_FLOOR', expectedRevision: expectedRevision + 1 });
  }
  return (
    <Page test="scout-screen">
      <header className="between">
        <div>
          <h1>Scout · Floor {scout.targetFloor}</h1>
          <small className="muted">Opening room · Floor {scout.targetFloor}</small>
        </div>
        <Utilities />
      </header>
      <div className="between">
        <p aria-live="polite">
          {scout.swapUsed ? (
            <span className="status-badge is-win">Order locked · Swap used</span>
          ) : first === null ? (
            'Select two cards to swap once, or keep this order.'
          ) : (
            'Choose a second card to swap with Slot ' + (first + 1) + '.'
          )}
        </p>
        {first !== null && !scout.swapUsed && (
          <button type="button" className="btn" onClick={() => choose(null)}>
            Cancel selection
          </button>
        )}
      </div>
      <div className="scout-grid">
        {scout.cardIds.map((id, i) => {
          const selected = i === first;
          return (
            <button
              key={id}
              className={selected ? 'scout-selected' : undefined}
              disabled={scout.swapUsed}
              aria-pressed={selected}
              onClick={() => swap(i)}
            >
              <span className="scout-slot">Slot {i + 1}</span>
              <CardFace card={scout.cards[id]} />
              {selected && <span className="scout-slot is-picked">SELECTED · Tap another card</span>}
            </button>
          );
        })}
      </div>
      <button className="btn primary" data-testid="btn-confirm-scout" onClick={descend}>
        Confirm Order &amp; Descend
      </button>
    </Page>
  );
}
