import { audioEngine } from '../audio';
import type { UserSettings } from '../engine';
import { loadSettings, saveSettings, storage, STORAGE_KEYS } from '../persistence';
import { applyThemeToElement, getTheme } from '../themes';
import { externalStore } from './external';

function initialSettings(): UserSettings {
  const loaded = loadSettings();
  if (
    storage.getItem(STORAGE_KEYS.settings) === null &&
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return { ...loaded, reducedMotion: true };
  }
  return loaded;
}
const { set, ...store } = externalStore<UserSettings>(initialSettings());
function apply(s: UserSettings) {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    applyThemeToElement(root, getTheme(s.themeId));
    Object.assign(root.dataset, {
      reducedMotion: String(s.reducedMotion),
      highContrast: String(s.highContrast),
      largeNumerals: String(s.largerNumerals),
      disableShake: String(s.disableShake),
      disableScanlines: String(s.disableScanlines),
      speed: s.animationSpeed,
    });
  }
  audioEngine.setSettings(s);
  audioEngine.setTheme(s.themeId);
}
apply(store.getSnapshot());
function update(patch: Partial<UserSettings>) {
  const next = { ...store.getSnapshot(), ...patch };
  apply(next);
  saveSettings(next);
  set(next);
}
export const settingsStore = {
  ...store,
  update,
  reload() {
    const s = initialSettings();
    apply(s);
    set(s);
  },
};
export const useSettings = store.useStore;
