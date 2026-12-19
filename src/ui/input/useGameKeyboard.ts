import { useEffect } from 'react';
import { gameStore as game } from '../../store/gameStore';

export function useGameKeyboard() {
  useEffect(() => {
    let held = false;
    function release() {
      if (held) {
        held = false;
        game.math(false);
      }
    }
    function down(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.isComposing) return;
      const ui = game.getSnapshot(),
        s = ui.committedState,
        key = e.key.toLowerCase();
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (key === 'escape' && ui.activeOverlay) {
        e.preventDefault();
        game.overlay(null);
        return;
      }
      if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      if (e.repeat && !key.startsWith('arrow')) return;
      const playing = !ui.atTitle && s?.phase === 'playing';
      const overlay = key === '?' ? 'rulebook' : key === 'd' && playing ? 'tracker' : null;
      if (overlay && (!ui.activeOverlay || ui.activeOverlay === overlay)) {
        e.preventDefault();
        game.overlay(ui.activeOverlay ? null : overlay);
        return;
      }
      if (!playing || !s?.room || ui.activeOverlay) return;
      const { cardIds, concealedCardId } = s.room;
      function chooseCard(id: string) {
        game.selectCard(id);
        if (game.getSnapshot().selectedCardId === id)
          document
            .querySelector<HTMLButtonElement>('[data-testid="room-card-' + cardIds.indexOf(id) + '"]')
            ?.focus({ preventScroll: true });
      }
      if (key === 'escape') {
        if (ui.pendingLethalAction) game.cancelLethal();
        else if (ui.altExpanded) game.math(false);
        else game.cancel();
      } else if (key === 'alt') {
        if (!ui.altExpanded) {
          held = true;
          game.math(true);
        }
      } else if (e.altKey) return;
      else if (/^[1-4]$/.test(key)) {
        const id = cardIds[Number(key) - 1];
        if (id) chooseCard(id);
      } else if (key === 'arrowleft' || key === 'arrowright') {
        const visible = cardIds.filter((id) => id !== concealedCardId);
        const index = visible.indexOf(ui.selectedCardId ?? '');
        const i =
          index === -1
            ? key === 'arrowleft'
              ? visible.length - 1
              : 0
            : (index + (key === 'arrowleft' ? -1 : 1) + visible.length) % visible.length;
        if (visible[i]) chooseCard(visible[i]);
      } else if (key === 'a' || key === 'b') {
        game.selectMethod(key === 'a' ? 'armed' : 'barehanded');
        if (game.getSnapshot().selectedMethod)
          document
            .querySelector<HTMLButtonElement>('.card-pos[aria-pressed=true]')
            ?.focus({ preventScroll: true });
      } else if (key === 'enter') {
        // A tab-focused control (especially Cancel) keeps its native Enter action.
        if (target?.closest('button') && !target.closest('.card-pos[aria-pressed=true]')) return;
        if (!ui.selectedCardId && ui.selectedBeltSlot === null) return;
        game.confirm();
      } else if (key === 'f') {
        if (!ui.pendingLethalAction) game.avoid();
      }
      else if (key === 'q' || key === 'e') {
        game.belt(key === 'q' ? 0 : 1);
        if (game.getSnapshot().selectedBeltSlot !== null) target?.closest('button')?.blur();
      } else return;
      e.preventDefault();
    }
    function up(e: KeyboardEvent) {
      if (e.key === 'Alt') release();
    }
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
    };
  }, []);
}
