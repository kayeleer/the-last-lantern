import { useLayoutEffect, useRef } from 'react';
import { CardFace } from '../../art';
import { gameStore as game, useGame } from '../../store/gameStore';
import { BossInfo, Icon } from '../common';
import { CompendiumModal } from './CompendiumModal';
import { CosmeticsModal } from './CosmeticsModal';
import { DeckTrackerModal, RelicList } from './DeckTrackerModal';
import { RulebookModal } from './RulebookModal';
import { SettingsModal } from './SettingsModal';
import { ThemeDrawer } from './ThemeDrawer';

const titles = {
  theme: 'Table themes',
  rulebook: 'Rulebook',
  settings: 'Settings',
  compendium: 'Compendium',
  cosmetics: 'Cosmetics Workshop',
  tracker: 'Deck Tracker',
  boss: 'Boss curse',
  trophies: 'Weapon history',
  relics: 'Keepsake & relics',
};
export function Overlay() {
  const { activeOverlay: id, committedState: s } = useGame();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      if (el.open) el.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [id]);
  if (!id) return null;
  const kills = s?.player.weapon?.slainMonsters.filter((k) => !!s.cards[k]) ?? [];
  return (
    <dialog
      data-testid={'overlay-' + id}
      ref={dialog}
      className="modal-shell"
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        game.overlay(null);
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
          game.overlay(null);
      }}
    >
      <header className="between">
        <h2 id="modal-title">{titles[id]}</h2>
        <button className="tool" autoFocus aria-label="Close" onClick={() => game.overlay(null)}>
          <Icon name="close" />
        </button>
      </header>
      <div className="modal-body">
        {id === 'theme' && <ThemeDrawer />}
        {id === 'rulebook' && <RulebookModal />}
        {id === 'settings' && <SettingsModal />}
        {id === 'compendium' && <CompendiumModal />}
        {id === 'cosmetics' && <CosmeticsModal />}
        {id === 'tracker' && s && <DeckTrackerModal s={s} />}
        {id === 'boss' && s?.activeBossId && <BossInfo id={s.activeBossId} run={s} />}
        {id === 'relics' && s && <RelicList s={s} />}
        {id === 'trophies' && s && (
          <>
            <p>{kills.length} slain · Oldest first</p>
            <div className="row">
              {kills.map((k) => (
                <div key={k} className="thumb">
                  <CardFace card={s.cards[k]} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
