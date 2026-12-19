import { crypt } from './crypt';
import { neon } from './neon';
import { grid } from './grid';
import { velvet } from './velvet';
import type { ThemeDefinition, ThemeId } from './types';

export const THEMES: Readonly<Record<ThemeId, ThemeDefinition>> = { crypt, neon, grid, velvet };
export const THEME_LIST: readonly ThemeDefinition[] = Object.values(THEMES);
export function getTheme(id?: string | null): ThemeDefinition {
  return id && Object.hasOwn(THEMES, id) ? THEMES[id as ThemeId] : crypt;
}
