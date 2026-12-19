import { useState } from 'react';
import { audioEngine } from '../../audio';
import type { AnimationSpeed } from '../../engine';
import { exportSave, importSave } from '../../persistence';
import { gameStore as game, useGame } from '../../store/gameStore';
import { settingsStore, useSettings } from '../../store/settingsStore';

const toggles = {
  muted: 'Mute',
  heartbeatEnabled: 'Heartbeat',
  reducedMotion: 'Reduced Motion',
  disableShake: 'Disable Shake',
  disableParticles: 'Disable Particles',
  disableScanlines: 'Disable Scanlines',
  highContrast: 'High Contrast',
  largerNumerals: 'Larger Numerals',
  confirmLethal: 'Confirm Lethal',
  showHints: 'Room hints',
};
export function SettingsModal() {
  const s = useSettings(),
    { committedState } = useGame();
  const [text, edit] = useState(''),
    [message, notify] = useState(''),
    [confirm, ask] = useState<'import' | 'tutorial' | null>(null);
  const [exported, setExported] = useState(false);
  function load() {
    const result = importSave(text);
    if (result.ok) game.reload();
    else notify(result.message);
    ask(null);
  }
  function change(value: string, isExport = false) {
    edit(value);
    setExported(isExport);
    notify('');
    ask(null);
  }
  return (
    <div className="stack">
      {(['masterVolume', 'effectsVolume', 'musicVolume'] as const).map((k, i) => (
        <label className="slider" key={k}>
          {['Master', 'Effects', 'Music'][i]}
          <input
            type="range"
            min="0"
            max="1"
            step=".01"
            value={s[k]}
            onChange={(e) => settingsStore.update({ [k]: e.target.valueAsNumber })}
          />
          <output>{Math.round(s[k] * 100)}%</output>
        </label>
      ))}
      <button
        type="button"
        className="btn"
        data-testid="btn-test-sound"
        onClick={async () => {
          if (s.muted || s.masterVolume <= 0 || s.effectsVolume <= 0) {
            notify('Unmute and raise volume to hear test sound.');
            return;
          }
          const ok = await audioEngine.unlock();
          if (ok) {
            audioEngine.sfx.playCascadeChord();
            notify('Played test chime.');
          } else {
            notify('Audio unavailable in this browser.');
          }
        }}
      >
        Test Sound
      </button>
      <label className="between">
        Animation Speed{' '}
        <select
          value={s.animationSpeed}
          onChange={(e) => settingsStore.update({ animationSpeed: e.target.value as AnimationSpeed })}
        >
          <option value="normal">Normal</option>
          <option value="fast">Fast</option>
          <option value="instant">Instant</option>
        </select>
      </label>
      <div className="catalog">
        {(Object.keys(toggles) as (keyof typeof toggles)[]).map((k) => (
          <label className="row" key={k}>
            <input
              type="checkbox"
              checked={s[k]}
              onChange={(e) => settingsStore.update({ [k]: e.target.checked })}
            />
            {toggles[k]}
          </label>
        ))}
      </div>
      <button
        className="btn"
        onClick={() => (committedState && !committedState.outcome ? ask('tutorial') : game.tutorial())}
      >
        Replay Tutorial
      </button>
      {confirm === 'tutorial' && (
        <div className="row">
          <p>This replaces the current run.</p>
          <button className="btn" onClick={game.tutorial}>
            Start Tutorial
          </button>
          <button onClick={() => ask(null)}>Cancel</button>
        </div>
      )}
      <h3>Save Export / Import</h3>
      <textarea
        aria-label="Save JSON"
        placeholder="Export your save or paste a save here"
        rows={4}
        value={text}
        onChange={(e) => change(e.target.value)}
      />
      <div className="row">
        <button className="btn" onClick={() => change(exportSave(), true)}>
          Export
        </button>
        <button
          className="btn"
          onClick={async () => {
            const data = text || exportSave();
            if (!text) change(data, true);
            try {
              await navigator.clipboard.writeText(data);
              notify('Copied.');
            } catch {
              notify('Select and copy the text manually.');
            }
          }}
        >
          Copy
        </button>
        <button
          className="btn"
          onClick={async () => {
            try {
              change(await navigator.clipboard.readText());
            } catch {
              notify('Paste directly into the text field.');
            }
          }}
        >
          Paste
        </button>
        <button className="btn" disabled={!text || exported} onClick={() => ask('import')}>
          Import
        </button>
      </div>
      {confirm === 'import' && (
        <div className="row">
          <p>Replace all saved progress and settings?</p>
          <button className="btn danger" onClick={load}>
            Confirm Import
          </button>
          <button onClick={() => ask(null)}>Cancel</button>
        </div>
      )}
      <p role="status">{message}</p>
      <small className="muted" data-testid="offline-status">
        Offline mode:{' '}
        {typeof navigator !== 'undefined' && navigator.serviceWorker?.controller
          ? 'Ready offline'
          : 'Caches automatically after install/reload'}
      </small>
    </div>
  );
}
