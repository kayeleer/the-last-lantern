import { useEffect, useState } from 'react';
import { audioEngine } from './audio';
import { storage } from './persistence';
import { gameStore as game, useGame } from './store/gameStore';
import { useMeta } from './store/metaStore';
import { useDisplay } from './store/presentationStore';
import { useSettings } from './store/settingsStore';
import { ThemeProvider } from './themes';
import { useGameKeyboard } from './ui/input/useGameKeyboard';
import { Overlay } from './ui/overlays/Overlay';
import { EndScreen } from './ui/screens/EndScreen';
import { GameTable } from './ui/screens/GameTable';
import { MerchantScreen } from './ui/screens/MerchantScreen';
import { ScoutScreen } from './ui/screens/ScoutScreen';
import { ShrineScreen } from './ui/screens/ShrineScreen';
import { TitleScreen } from './ui/screens/TitleScreen';

function Screen() {
  const { atTitle, committedState: s } = useGame();
  if (atTitle || !s) return <TitleScreen />;
  switch (s.phase) {
    case 'playing':
      return <GameTable s={s} />;
    case 'shrine':
      return <ShrineScreen s={s} />;
    case 'shop':
      return <MerchantScreen s={s} />;
    case 'scout':
      return <ScoutScreen s={s} />;
    case 'victory':
    case 'defeat':
      return <EndScreen s={s} />;
  }
}
function Narration() {
  const { revision, narration } = useDisplay();
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      <span key={revision}>{narration}</span>
    </div>
  );
}
function Notice() {
  const { recoveryNotice, storageMemoryOnly } = useGame();
  const { storageWarning } = useMeta();
  const [dismissedKey, hide] = useState<string | null>(null);
  const memory = storageMemoryOnly || storageWarning || storage.memoryOnly;
  const text = [recoveryNotice, memory ? 'Storage unavailable. Progress is in memory only.' : '']
    .filter(Boolean)
    .join(' ');
  if (!text || dismissedKey === text) return null;
  return (
    <aside className="recovery panel" role="status" data-testid="recovery-banner">
      {text}
      <button
        className="btn"
        onClick={() => {
          hide(text);
          game.dismiss();
        }}
      >
        Dismiss
      </button>
    </aside>
  );
}
export function App() {
  const settings = useSettings();
  useGameKeyboard();
  useEffect(() => {
    const unlockEvents = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'] as const;
    const resumeEvents = ['pointerdown', 'touchend', 'click'] as const;
    let unlocked = false;
    function removeUnlock() {
      for (const name of unlockEvents) window.removeEventListener(name, unlock, true);
    }
    function unlock() {
      void audioEngine.unlock().then((ok) => {
        if (ok) {
          unlocked = true;
          removeUnlock();
        }
      });
    }
    function onResumeGesture() {
      if (unlocked) audioEngine.resumeIfSuspended();
    }
    function onVisibility() {
      audioEngine.setDocumentHidden(document.hidden);
      if (!document.hidden) audioEngine.resumeIfSuspended();
    }
    for (const name of unlockEvents) window.addEventListener(name, unlock, true);
    for (const name of resumeEvents) window.addEventListener(name, onResumeGesture, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      removeUnlock();
      for (const name of resumeEvents) window.removeEventListener(name, onResumeGesture, true);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  return (
    <ThemeProvider themeId={settings.themeId}>
      <Screen />
      <Notice />
      <Narration />
      <Overlay />
    </ThemeProvider>
  );
}
export default App;
