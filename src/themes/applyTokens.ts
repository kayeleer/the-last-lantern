import type { ThemeDefinition } from './types';

export function applyThemeToElement(el: HTMLElement, theme: ThemeDefinition) {
  for (const [key, value] of Object.entries(theme.tokens)) {
    el.style.setProperty('--' + key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()), value);
  }
  for (const key of ['grain', 'bloom', 'vignette'] as const)
    el.style.setProperty('--' + key, String(theme.overlays[key]));
  el.style.setProperty('--motion-scale', String(theme.motionScale));
  el.dataset.theme = theme.id;
  el.dataset.chamfered = String(theme.overlays.chamfered);
  el.dataset.scanlines = String(theme.overlays.scanlines);
}
